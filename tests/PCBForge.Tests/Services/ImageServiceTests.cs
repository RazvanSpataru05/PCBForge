using System.Buffers.Binary;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Services;
using SkiaSharp;

namespace PCBForge.Tests.Services;

public sealed class ImageServiceTests : IDisposable
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "pcbforge-tests", Guid.NewGuid().ToString("N"));
    private readonly ImageService _service;

    public ImageServiceTests()
    {
        var env = new Mock<IWebHostEnvironment>();
        env.Setup(e => e.ContentRootPath).Returns(_root);
        _service = new ImageService(env.Object);
    }

    public void Dispose()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, true);
    }

    private string Uploads(string relative) => Path.Combine(_root, "App_Data", "uploads", relative);

    private static IFormFile File(byte[] bytes, string fileName, long? length = null) =>
        new FormFile(new MemoryStream(bytes), 0, length ?? bytes.Length, "file", fileName);

    private static byte[] Png(int width, int height, Action<SKCanvas>? draw = null)
    {
        using var surface = SKSurface.Create(new SKImageInfo(width, height));
        surface.Canvas.Clear(SKColors.White);
        draw?.Invoke(surface.Canvas);
        using var image = surface.Snapshot();
        using var data = image.Encode(SKEncodedImageFormat.Png, 100);
        return data.ToArray();
    }

    private static byte[] Checkerboard(int size, int cell) => Png(size, size, canvas =>
    {
        using var black = new SKPaint { Color = SKColors.Black };
        for (var y = 0; y < size; y += cell)
            for (var x = (y / cell) % 2 * cell; x < size; x += cell * 2)
                canvas.DrawRect(x, y, cell, cell, black);
    });

    private static byte[] PngHeaderOnly(int width, int height)
    {
        static byte[] Chunk(string type, byte[] data)
        {
            var typeBytes = Encoding.ASCII.GetBytes(type);
            var chunk = new byte[12 + data.Length];
            BinaryPrimitives.WriteInt32BigEndian(chunk, data.Length);
            typeBytes.CopyTo(chunk, 4);
            data.CopyTo(chunk, 8);
            BinaryPrimitives.WriteUInt32BigEndian(chunk.AsSpan(8 + data.Length), Crc32([.. typeBytes, .. data]));
            return chunk;
        }

        var header = new byte[13];
        BinaryPrimitives.WriteInt32BigEndian(header, width);
        BinaryPrimitives.WriteInt32BigEndian(header.AsSpan(4), height);
        header[8] = 8;
        header[9] = 2;
        byte[] signature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        return [.. signature, .. Chunk("IHDR", header), .. Chunk("IDAT", [0x78, 0x9C, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01]), .. Chunk("IEND", [])];
    }

    private static uint Crc32(byte[] data)
    {
        var crc = 0xFFFFFFFFu;
        foreach (var b in data)
        {
            crc ^= b;
            for (var k = 0; k < 8; k++)
                crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
        }
        return ~crc;
    }

    private static double Contrast(SKBitmap bitmap)
    {
        double min = 255, max = 0;
        for (var y = bitmap.Height / 4; y < bitmap.Height * 3 / 4; y++)
            for (var x = bitmap.Width / 4; x < bitmap.Width * 3 / 4; x++)
            {
                var c = bitmap.GetPixel(x, y);
                double luminance = (c.Red + c.Green + c.Blue) / 3.0;
                min = Math.Min(min, luminance);
                max = Math.Max(max, luminance);
            }
        return max - min;
    }

    [Fact]
    public async Task Empty_file_is_rejected()
    {
        var ex = await Assert.ThrowsAsync<InvalidImageException>(() => _service.SaveTemplatePreviewAsync(File([], "a.png")));
        Assert.Contains("empty", ex.Message);
    }

    [Fact]
    public async Task File_larger_than_12_MB_is_rejected_before_it_is_read()
    {
        var file = File(Png(4, 4), "big.png", ImageService.MaxFileSize + 1);

        var ex = await Assert.ThrowsAsync<InvalidImageException>(() => _service.SaveTemplatePreviewAsync(file));
        Assert.Contains("12 MB", ex.Message);
    }

    [Theory]
    [InlineData("image.gif")]
    [InlineData("image.svg")]
    [InlineData("image.png.exe")]
    [InlineData("image")]
    public async Task Only_png_and_jpg_extensions_are_accepted(string fileName)
    {
        var ex = await Assert.ThrowsAsync<InvalidImageException>(() => _service.SaveTemplatePreviewAsync(File(Png(4, 4), fileName)));
        Assert.Contains(".png and .jpg", ex.Message);
    }

    [Fact]
    public async Task Text_file_renamed_to_png_is_rejected_by_its_content()
    {
        var file = File(Encoding.UTF8.GetBytes("<script>alert(1)</script>"), "evil.png");

        var ex = await Assert.ThrowsAsync<InvalidImageException>(() => _service.SaveTemplatePreviewAsync(file));
        Assert.Contains("not a real PNG or JPG", ex.Message);
    }

    [Fact]
    public async Task Image_over_40_megapixels_is_rejected_without_decoding_it()
    {
        var file = File(PngHeaderOnly(8000, 6000), "huge.png");

        var ex = await Assert.ThrowsAsync<InvalidImageException>(() => _service.SaveTemplatePreviewAsync(file));
        Assert.Contains("resolution", ex.Message);
    }

    [Fact]
    public async Task Upper_case_extension_is_accepted()
    {
        var path = await _service.SaveTemplatePreviewAsync(File(Png(20, 10), "BOARD.PNG"));

        Assert.True(System.IO.File.Exists(Uploads(path)));
    }

    [Fact]
    public async Task Preview_is_saved_as_jpg_with_a_random_name_and_the_same_size()
    {
        var path = await _service.SaveTemplatePreviewAsync(File(Png(120, 80), "board.png"));

        Assert.Matches("^previews/[0-9a-f]{32}\\.jpg$", path);
        using var codec = SKCodec.Create(Uploads(path));
        Assert.Equal(SKEncodedImageFormat.Jpeg, codec.EncodedFormat);
        Assert.Equal(120, codec.Info.Width);
        Assert.Equal(80, codec.Info.Height);
    }

    [Fact]
    public async Task Preview_is_blurred_so_fine_details_cannot_be_copied()
    {
        var original = Checkerboard(200, 4);
        using var sharp = SKBitmap.Decode(original);

        var path = await _service.SaveTemplatePreviewAsync(File(original, "board.png"));

        using var blurred = SKBitmap.Decode(Uploads(path));
        Assert.True(Contrast(sharp) > 200);
        Assert.True(Contrast(blurred) < 40, $"contrast after blur was {Contrast(blurred)}");
    }

    [Fact]
    public async Task Two_uploads_of_the_same_image_get_different_file_names()
    {
        var bytes = Png(10, 10);

        var first = await _service.SaveTemplatePreviewAsync(File(bytes, "a.png"));
        var second = await _service.SaveTemplatePreviewAsync(File(bytes, "a.png"));

        Assert.NotEqual(first, second);
    }

    [Fact]
    public async Task Avatar_is_cropped_and_resized_to_a_256_px_png()
    {
        var path = await _service.SaveAvatarAsync(File(Png(600, 400), "me.jpg"), new AvatarCropDto { X = 100, Y = 50, Size = 300 });

        Assert.Matches("^avatars/[0-9a-f]{32}\\.png$", path);
        using var codec = SKCodec.Create(Uploads(path));
        Assert.Equal(SKEncodedImageFormat.Png, codec.EncodedFormat);
        Assert.Equal(256, codec.Info.Width);
        Assert.Equal(256, codec.Info.Height);
    }

    [Fact]
    public async Task Avatar_crop_outside_the_image_is_pulled_back_inside_instead_of_failing()
    {
        var path = await _service.SaveAvatarAsync(File(Png(100, 80), "me.png"), new AvatarCropDto { X = 5000, Y = 5000, Size = 9000 });

        using var codec = SKCodec.Create(Uploads(path));
        Assert.Equal(256, codec.Info.Width);
    }

    [Fact]
    public async Task Deleting_a_saved_file_removes_it_from_disk()
    {
        var path = await _service.SaveTemplatePreviewAsync(File(Png(10, 10), "a.png"));

        _service.Delete(path);

        Assert.False(System.IO.File.Exists(Uploads(path)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("previews/missing0000000000000000000000000.jpg")]
    [InlineData("../../appsettings.json")]
    [InlineData("previews/../../secret.png")]
    public void Delete_ignores_empty_missing_or_unsafe_paths(string? path)
    {
        var outside = Path.Combine(_root, "secret.png");
        Directory.CreateDirectory(_root);
        System.IO.File.WriteAllText(outside, "keep me");

        _service.Delete(path);

        Assert.True(System.IO.File.Exists(outside));
    }

    [Fact]
    public void Valid_preview_name_maps_to_a_file_inside_the_uploads_folder()
    {
        var name = new string('a', 32) + ".jpg";

        var path = _service.GetPhysicalPath("previews", name);

        Assert.Equal(Path.GetFullPath(Uploads(Path.Combine("previews", name))), Path.GetFullPath(path!));
    }

    [Theory]
    [InlineData("previews", "../appsettings.json")]
    [InlineData("previews", "..\\appsettings.json")]
    [InlineData("previews", "abc.jpg")]
    [InlineData("previews", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.jpg")]
    [InlineData("previews", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.gif")]
    [InlineData("previews", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg.exe")]
    [InlineData("secrets", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg")]
    [InlineData("..", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg")]
    public void Unsafe_or_unknown_image_paths_are_refused(string folder, string fileName)
    {
        Assert.Null(_service.GetPhysicalPath(folder, fileName));
    }
}

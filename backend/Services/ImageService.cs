using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using SkiaSharp;
using System.Text.RegularExpressions;

namespace PCBForge.backend.Services
{
    public class ImageService : IImageService
    {
        public const long MaxFileSize = 12 * 1024 * 1024;
        public const long MaxRequestSize = MaxFileSize + 64 * 1024;

        private const string PreviewFolder = "previews";
        private const string AvatarFolder = "avatars";
        private const long MaxPixels = 40_000_000;
        private const float PreviewBlurSigma = 12f;
        private const int PreviewJpegQuality = 80;
        private const int AvatarSize = 256;

        private static readonly string[] AllowedExtensions = [".png", ".jpg", ".jpeg"];
        private static readonly Regex FileNamePattern = new(@"^[0-9a-f]{32}\.(png|jpg)$");
        private static readonly SKSamplingOptions Sampling = new(SKCubicResampler.Mitchell);

        private readonly string _root;

        public ImageService(IWebHostEnvironment env)
        {
            _root = Path.Combine(env.ContentRootPath, "App_Data", "uploads");
            Directory.CreateDirectory(Path.Combine(_root, PreviewFolder));
            Directory.CreateDirectory(Path.Combine(_root, AvatarFolder));
        }
        
        public async Task<string> SaveTemplatePreviewAsync(IFormFile file, CancellationToken ct = default)
        {
            // applies blur to preview image 
            using var source = await LoadValidateAsync(file, ct);
            using var surface = SKSurface.Create(new SKImageInfo(source.Width, source.Height));
            using var blur = new SKPaint
            {
                ImageFilter = SKImageFilter.CreateBlur(PreviewBlurSigma, PreviewBlurSigma, SKShaderTileMode.Clamp)
            };
            using var sourceImage = SKImage.FromBitmap(source);

            surface.Canvas.DrawImage(sourceImage, 0, 0, Sampling, blur);

            var relativePath = $"{PreviewFolder}/{Guid.NewGuid():N}.jpg";
            using var result = surface.Snapshot();
            await SaveAsync(result, SKEncodedImageFormat.Jpeg, PreviewJpegQuality, relativePath, ct);
            return relativePath;
        }

        public async Task<string> SaveAvatarAsync(IFormFile file, AvatarCropDto crop, CancellationToken ct = default)
        {
            // saves avatar and crops if it's the case 
            using var source = await LoadValidateAsync(file, ct);
            using var surface = SKSurface.Create(new SKImageInfo(AvatarSize, AvatarSize));
            using var sourceImage = SKImage.FromBitmap(source);

            surface.Canvas.DrawImage(sourceImage, ClampCrop(crop, source.Width, source.Height), SKRect.Create(AvatarSize, AvatarSize), Sampling);

            var relativePath = $"{AvatarFolder}/{Guid.NewGuid():N}.png";
            using var result = surface.Snapshot();
            await SaveAsync(result, SKEncodedImageFormat.Png, 100, relativePath, ct);
            return relativePath;
        }

        public void Delete(string? relativePath)
        {
            var parts = relativePath?.Split('/');
            if (parts is not { Length: 2 }) return;

            var fullPath = GetPhysicalPath(parts[0], parts[1]);
            if (fullPath != null && File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }

        public string? GetPhysicalPath(string folder, string fileName)
        {
            if (folder != PreviewFolder && folder != AvatarFolder) return null;
            if (!FileNamePattern.IsMatch(fileName)) return null;
            return Path.Combine(_root, folder, fileName);
        }

        private async Task<SKBitmap> LoadValidateAsync(IFormFile file, CancellationToken ct)
        {
            // validates upload limit
            if (file.Length == 0)
            {
                throw new InvalidImageException("The file is empty.");
            }

            if (file.Length > MaxFileSize)
            {
                throw new InvalidImageException("The image must be at most 12 MB.");
            }

            if (!AllowedExtensions.Contains(Path.GetExtension(file.FileName).ToLowerInvariant()))
            {
                throw new InvalidImageException("Only .png and .jpg images are allowed.");
            }

            using var buffer = new MemoryStream();
            await file.CopyToAsync(buffer, ct);
            buffer.Position = 0;

            using var codec = SKCodec.Create(buffer);
            if (codec == null || codec.EncodedFormat is not (SKEncodedImageFormat.Png or SKEncodedImageFormat.Jpeg))
            {
                throw new InvalidImageException("The file is not a real PNG or JPG image.");
            }

            if ((long)codec.Info.Width * codec.Info.Height > MaxPixels)
            {
                throw new InvalidImageException("The image resolution is too large.");
            }

            var bitmap = SKBitmap.Decode(codec, codec.Info.WithColorType(SKColorType.Rgba8888).WithAlphaType(SKAlphaType.Premul))
                ?? throw new InvalidImageException("The image is damaged and cannot be read.");

            return ApplyOrientation(bitmap, codec.EncodedOrigin);
        }

        private static SKBitmap ApplyOrientation(SKBitmap source, SKEncodedOrigin origin)
        {
            var (degrees, swap) = origin switch
            {
                SKEncodedOrigin.BottomRight => (180, false),
                SKEncodedOrigin.RightTop => (90, true),
                SKEncodedOrigin.LeftBottom => (270, true),
                _ => (0, false)
            };
            if (degrees == 0) return source;

            var rotated = new SKBitmap(swap ? source.Height : source.Width, swap ? source.Width : source.Height);
            using (var canvas = new SKCanvas(rotated))
            {
                canvas.Translate(rotated.Width / 2f, rotated.Height / 2f);
                canvas.RotateDegrees(degrees);
                canvas.Translate(-source.Width / 2f, -source.Height / 2f);
                using var image = SKImage.FromBitmap(source);
                canvas.DrawImage(image, 0, 0, Sampling);
            }
            source.Dispose();
            return rotated;
        }

        private static SKRect ClampCrop(AvatarCropDto crop, int width, int height)
        {
            var size = Math.Clamp(crop.Size, 1, Math.Min(width, height));
            var x = Math.Clamp(crop.X, 0, width - size);
            var y = Math.Clamp(crop.Y, 0, height - size);
            return SKRect.Create(x, y, size, size);
        }

        private async Task SaveAsync(SKImage image, SKEncodedImageFormat format,
            int quality, string relativePath, CancellationToken ct)
        {
            using var data = image.Encode(format, quality);
            await using var output = File.Create(Path.Combine(_root, relativePath));
            await data.AsStream().CopyToAsync(output, ct);
        }
    }
}

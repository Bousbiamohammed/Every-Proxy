import type { GeneratedFile } from '../types/project';

/**
 * Generates all binary PNG brand assets derived from the user's attached
 * white-on-#00C5D8 logo mark. Actual PNG bytes are served from /assets/brand/
 * and fetched when exporting the Android Studio ZIP archive.
 */
export function generateBrandPngAssets(): GeneratedFile[] {
  const specs: Array<{
    resPath: string;
    assetUrl: string;
    description: string;
  }> = [
    // Adaptive icon layers (108dp canvas @ xxxhdpi = 432x432, mark inside 66dp safe zone)
    {
      resPath: 'drawable-nodpi/ic_launcher_foreground.png',
      assetUrl: '/assets/brand/drawable-nodpi/ic_launcher_foreground.png',
      description: 'Adaptive launcher foreground layer (432x432, white mark centered inside the 66dp safe zone of the 108dp canvas).',
    },
    {
      resPath: 'drawable-nodpi/ic_launcher_monochrome.png',
      assetUrl: '/assets/brand/drawable-nodpi/ic_launcher_monochrome.png',
      description: 'Android 13+ themed icon monochrome layer using the white mark alpha mask on transparent background.',
    },
    // SplashScreen API logo (288x288, mark sized inside Android 12+ inner circle)
    {
      resPath: 'drawable-nodpi/ic_splash_logo.png',
      assetUrl: '/assets/brand/drawable-nodpi/ic_splash_logo.png',
      description: 'Centered white mark (288x288) for Android 12+ SplashScreen API and pre-12 launch window on #00C5D8.',
    },
    // Notification large icon (cyan #00C5D8 circle badge with white mark)
    {
      resPath: 'drawable-nodpi/ic_notification_large.png',
      assetUrl: '/assets/brand/drawable-nodpi/ic_notification_large.png',
      description: 'Full-color #00C5D8 circular notification large icon (192x192) displaying the ProxyRelay mark.',
    },
    // In-app header mark (rounded square cyan badge)
    {
      resPath: 'drawable-nodpi/ic_brand_mark.png',
      assetUrl: '/assets/brand/drawable-nodpi/ic_brand_mark.png',
      description: 'Compact cyan rounded-square brand mark (128x128) rendered next to ProxyRelay in the app toolbar.',
    },
    // Notification small icons (pure white on transparent, safe for Android tinting)
    {
      resPath: 'drawable-mdpi/ic_stat_proxy.png',
      assetUrl: '/assets/brand/drawable-mdpi/ic_stat_proxy.png',
      description: 'White-on-transparent notification small icon (mdpi, 24x24).',
    },
    {
      resPath: 'drawable-hdpi/ic_stat_proxy.png',
      assetUrl: '/assets/brand/drawable-hdpi/ic_stat_proxy.png',
      description: 'White-on-transparent notification small icon (hdpi, 36x36).',
    },
    {
      resPath: 'drawable-xhdpi/ic_stat_proxy.png',
      assetUrl: '/assets/brand/drawable-xhdpi/ic_stat_proxy.png',
      description: 'White-on-transparent notification small icon (xhdpi, 48x48).',
    },
    {
      resPath: 'drawable-xxhdpi/ic_stat_proxy.png',
      assetUrl: '/assets/brand/drawable-xxhdpi/ic_stat_proxy.png',
      description: 'White-on-transparent notification small icon (xxhdpi, 72x72).',
    },
    {
      resPath: 'drawable-xxxhdpi/ic_stat_proxy.png',
      assetUrl: '/assets/brand/drawable-xxxhdpi/ic_stat_proxy.png',
      description: 'White-on-transparent notification small icon (xxxhdpi, 96x96).',
    },
    // Legacy launcher mipmaps (mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144, xxxhdpi 192)
    {
      resPath: 'mipmap-mdpi/ic_launcher.png',
      assetUrl: '/assets/brand/mipmap-mdpi/ic_launcher.png',
      description: 'Legacy launcher PNG icon (mdpi, 48x48) on solid #00C5D8.',
    },
    {
      resPath: 'mipmap-hdpi/ic_launcher.png',
      assetUrl: '/assets/brand/mipmap-hdpi/ic_launcher.png',
      description: 'Legacy launcher PNG icon (hdpi, 72x72) on solid #00C5D8.',
    },
    {
      resPath: 'mipmap-xhdpi/ic_launcher.png',
      assetUrl: '/assets/brand/mipmap-xhdpi/ic_launcher.png',
      description: 'Legacy launcher PNG icon (xhdpi, 96x96) on solid #00C5D8.',
    },
    {
      resPath: 'mipmap-xxhdpi/ic_launcher.png',
      assetUrl: '/assets/brand/mipmap-xxhdpi/ic_launcher.png',
      description: 'Legacy launcher PNG icon (xxhdpi, 144x144) on solid #00C5D8.',
    },
    {
      resPath: 'mipmap-xxxhdpi/ic_launcher.png',
      assetUrl: '/assets/brand/mipmap-xxxhdpi/ic_launcher.png',
      description: 'Legacy launcher PNG icon (xxxhdpi, 192x192) on solid #00C5D8.',
    },
    // Round launcher mipmaps (mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144, xxxhdpi 192)
    {
      resPath: 'mipmap-mdpi/ic_launcher_round.png',
      assetUrl: '/assets/brand/mipmap-mdpi/ic_launcher_round.png',
      description: 'Legacy round launcher PNG icon (mdpi, 48x48) masked cleanly on #00C5D8.',
    },
    {
      resPath: 'mipmap-hdpi/ic_launcher_round.png',
      assetUrl: '/assets/brand/mipmap-hdpi/ic_launcher_round.png',
      description: 'Legacy round launcher PNG icon (hdpi, 72x72) masked cleanly on #00C5D8.',
    },
    {
      resPath: 'mipmap-xhdpi/ic_launcher_round.png',
      assetUrl: '/assets/brand/mipmap-xhdpi/ic_launcher_round.png',
      description: 'Legacy round launcher PNG icon (xhdpi, 96x96) masked cleanly on #00C5D8.',
    },
    {
      resPath: 'mipmap-xxhdpi/ic_launcher_round.png',
      assetUrl: '/assets/brand/mipmap-xxhdpi/ic_launcher_round.png',
      description: 'Legacy round launcher PNG icon (xxhdpi, 144x144) masked cleanly on #00C5D8.',
    },
    {
      resPath: 'mipmap-xxxhdpi/ic_launcher_round.png',
      assetUrl: '/assets/brand/mipmap-xxxhdpi/ic_launcher_round.png',
      description: 'Legacy round launcher PNG icon (xxxhdpi, 192x192) masked cleanly on #00C5D8.',
    },
  ];

  return specs.map((spec) => ({
    path: `app/src/main/res/${spec.resPath}`,
    language: 'png',
    category: 'resources',
    description: spec.description,
    content: `[Binary PNG asset · ${spec.resPath}]`,
    isBinary: true,
    assetUrl: spec.assetUrl,
  }));
}

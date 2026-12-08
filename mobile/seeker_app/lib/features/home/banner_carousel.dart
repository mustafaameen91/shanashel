import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../listing_detail/presentation/listing_detail_screen.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'banners.dart';

/// Swipeable promotional banners on the home feed. Renders nothing until at
/// least one active banner is loaded, so it never reserves empty space.
class BannerCarousel extends ConsumerStatefulWidget {
  const BannerCarousel({super.key});

  @override
  ConsumerState<BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends ConsumerState<BannerCarousel> {
  final _page = PageController(viewportFraction: 0.92);
  int _index = 0;

  @override
  void dispose() {
    _page.dispose();
    super.dispose();
  }

  void _tap(BuildContext context, HomeBanner b) {
    switch (b.linkType) {
      case 'listing':
        if (b.linkValue != null && b.linkValue!.isNotEmpty) {
          context.push('${ListingDetailScreen.path}/${b.linkValue}');
        }
      case 'url':
        final v = b.linkValue;
        if (v != null && v.isNotEmpty) {
          launchUrl(Uri.parse(v), mode: LaunchMode.externalApplication);
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final banners = ref.watch(bannersProvider).asData?.value ?? const [];
    if (banners.isEmpty) return const SizedBox.shrink();

    return Column(
      children: [
        const SizedBox(height: Tokens.sMd),
        SizedBox(
          height: 128,
          child: PageView.builder(
            controller: _page,
            itemCount: banners.length,
            onPageChanged: (i) => setState(() => _index = i),
            itemBuilder: (context, i) => _Card(
              banner: banners[i],
              onTap: () => _tap(context, banners[i]),
            ),
          ),
        ),
        if (banners.length > 1) ...[
          const SizedBox(height: Tokens.sSm),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (var i = 0; i < banners.length; i++)
                AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  width: i == _index ? 14 : 5,
                  height: 5,
                  decoration: BoxDecoration(
                    color: i == _index ? Tokens.petrol : Tokens.line,
                    borderRadius: BorderRadius.circular(3),
                  ),
                ),
            ],
          ),
        ],
      ],
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.banner, required this.onTap});
  final HomeBanner banner;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm),
      child: GestureDetector(
        onTap: onTap,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.network(
                banner.imageUrl,
                fit: BoxFit.cover,
                loadingBuilder: (c, child, p) =>
                    p == null ? child : Container(color: Tokens.line),
                errorBuilder: (c, _, _) =>
                    Container(color: Tokens.petrol.withValues(alpha: 0.12)),
              ),
              // Legibility scrim behind the text.
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: AlignmentDirectional.centerStart,
                    end: AlignmentDirectional.centerEnd,
                    colors: [Colors.black54, Colors.transparent],
                  ),
                ),
              ),
              PositionedDirectional(
                start: Tokens.sLg,
                end: Tokens.sLg,
                bottom: Tokens.sMd,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      banner.titleAr,
                      style: AppText.title.copyWith(color: Colors.white),

                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (banner.subtitleAr != null &&
                        banner.subtitleAr!.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        banner.subtitleAr!,
                        style: AppText.caption.copyWith(color: Colors.white70),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

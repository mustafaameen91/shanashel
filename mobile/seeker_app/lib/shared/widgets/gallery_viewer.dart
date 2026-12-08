import 'package:flutter/material.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../core/format/fmt.dart';
import '../../theme/tokens.g.dart';
import 'sub_page_header.dart';

/// Fullscreen, swipeable, pinch-to-zoom image viewer. Reusable.
/// Open with `GalleryViewer.open(context, images, initialIndex)`.
class GalleryViewer extends StatefulWidget {
  const GalleryViewer({super.key, required this.images, this.initialIndex = 0});

  final List<String> images;
  final int initialIndex;

  static Future<void> open(
    BuildContext context,
    List<String> images, {
    int initialIndex = 0,
  }) {
    return Navigator.of(context).push(
      PageRouteBuilder(
        opaque: false,
        barrierColor: Colors.black,
        transitionDuration: const Duration(milliseconds: 200),
        pageBuilder: (_, _, _) =>
            GalleryViewer(images: images, initialIndex: initialIndex),
        transitionsBuilder: (_, anim, _, child) =>
            FadeTransition(opacity: anim, child: child),
      ),
    );
  }

  @override
  State<GalleryViewer> createState() => _GalleryViewerState();
}

class _GalleryViewerState extends State<GalleryViewer> {
  late final PageController _controller = PageController(
    initialPage: widget.initialIndex,
  );
  late int _index = widget.initialIndex;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        children: [
          PageView.builder(
            controller: _controller,
            itemCount: widget.images.length,
            onPageChanged: (i) => setState(() => _index = i),
            itemBuilder: (context, i) {
              return InteractiveViewer(
                minScale: 1,
                maxScale: 4,
                child: Center(
                  child: Image.network(
                    widget.images[i],
                    fit: BoxFit.contain,
                    gaplessPlayback: true,
                    errorBuilder: (context, _, _) => const Icon(
                      AppIcons.home,
                      color: Colors.white24,
                      size: 64,
                    ),
                  ),
                ),
              );
            },
          ),
          // Close button: the same round chip as every page header.
          SafeArea(
            child: Align(
              alignment: AlignmentDirectional.topStart,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: Tokens.sLg,
                  vertical: Tokens.sSm,
                ),
                child: HeaderChip(
                  icon: AppIcons.close,
                  semanticLabel: MaterialLocalizations.of(
                    context,
                  ).closeButtonTooltip,
                  onTap: () => Navigator.of(context).maybePop(),
                ),
              ),
            ),
          ),
          // Counter.
          if (widget.images.length > 1)
            SafeArea(
              child: Align(
                alignment: Alignment.bottomCenter,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 24),
                  child: Text(
                    '${Fmt.number(_index + 1)} / ${Fmt.number(widget.images.length)}',
                    style: AppText.body.copyWith(color: Colors.white),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

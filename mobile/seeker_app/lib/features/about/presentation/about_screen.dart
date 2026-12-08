import 'package:flutter/material.dart';

import '../../../core/app_info.dart';
import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/brand_mark.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';

/// About page: the brand mark, a short story about the app, and the version.
class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  static const String path = '/about';

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: l.aboutUs),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  Tokens.sLg,
                  Tokens.sLg,
                  Tokens.s3xl,
                ),
                children: [
                  const SizedBox(height: Tokens.sLg),
                  const Center(child: BrandMark()),
                  const SizedBox(height: Tokens.sLg),
                  Text(
                    l.appName,
                    textAlign: TextAlign.center,
                    style: AppText.displayS,
                  ),
                  const SizedBox(height: Tokens.sXs),
                  Text(
                    l.appTagline,
                    textAlign: TextAlign.center,
                    style: AppText.caption.copyWith(color: Tokens.slate),
                  ),
                  const SizedBox(height: Tokens.s2xl),
                  _Card(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(l.aboutSectionTitle, style: AppText.title),
                        const SizedBox(height: Tokens.sMd),
                        Text(
                          l.aboutBody,
                          style: AppText.body.copyWith(height: 1.7),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: Tokens.sLg),
                  _Card(
                    child: Row(
                      children: [
                        const Icon(
                          AppIcons.about,
                          size: 22,
                          color: Tokens.petrol,
                        ),
                        const SizedBox(width: Tokens.sMd),
                        Expanded(
                          child: Text(l.versionLabel, style: AppText.body),
                        ),
                        Text(
                          Fmt.iso(AppInfo.version),
                          style: AppText.body.copyWith(
                            color: Tokens.petrol,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: Tokens.s2xl),
                  _Footer(madeIn: l.aboutMadeIn, rights: l.aboutRights),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      child: child,
    );
  }
}

class _Footer extends StatelessWidget {
  const _Footer({required this.madeIn, required this.rights});
  final String madeIn;
  final String rights;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(AppIcons.location, size: 15, color: Tokens.slate),
            const SizedBox(width: Tokens.sXs),
            Text(madeIn, style: AppText.caption.copyWith(color: Tokens.slate)),
          ],
        ),
        const SizedBox(height: Tokens.sSm),
        Text(
          rights,
          textAlign: TextAlign.center,
          style: AppText.micro.copyWith(color: Tokens.slate),
        ),
      ],
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => Navigator.of(context).maybePop(),
            child: const GlassSurface(
              circle: true,
              padding: EdgeInsets.all(Tokens.sMd),
              child: Icon(AppIcons.back, size: 22, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
            ),
          ),
          const SizedBox(width: 46), // balances the back button
        ],
      ),
    );
  }
}

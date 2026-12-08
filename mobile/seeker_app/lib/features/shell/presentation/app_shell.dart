import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/tokens.g.dart';

/// Bottom-tab scaffold. Four tabs max: Search, Saved, Enquiries, Account
/// (BUILD-DOC section 6). No "Home" tab — search is home.
///
/// The nav is a floating glassmorphism pill: the area around it is fully
/// transparent (extendBody lets content scroll behind), and the pill itself is
/// frosted glass (backdrop blur + translucent surface + hairline border).
class AppShell extends StatelessWidget {
  const AppShell({super.key, required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final items = <_NavSpec>[
      _NavSpec(AppIcons.search, l.navSearch),
      _NavSpec(AppIcons.favourite, l.navSaved),
      _NavSpec(AppIcons.chat, l.navEnquiries),
      _NavSpec(AppIcons.user, l.navAccount),
    ];
    return Scaffold(
      extendBody: true, // content flows behind the transparent nav area
      backgroundColor: Colors.transparent,
      body: navigationShell,
      bottomNavigationBar: Container(
        padding: EdgeInsets.only(bottom: Tokens.sMd),
        color: Colors.red.withAlpha(0),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.s2xl,
            0,
            Tokens.s2xl,
            Tokens.sMd,
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
            child: BackdropFilter(
              // Strong blur so the property content behind reads as frosted glass.
              filter: ImageFilter.blur(sigmaX: 30, sigmaY: 30),
              child: Container(
                height: 64,
                padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm),
                decoration: BoxDecoration(
                  // Very light veil: mostly transparent so content shows through.
                  // Just enough tint to keep icons legible over busy photos.
                  color: Colors.transparent,
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  border: Border.all(
                    color: Colors.white.withValues(alpha: 0.60),
                    width: 1,
                  ),
                  boxShadow: const [
                    BoxShadow(
                      color: Tokens.shadowFloatColor,
                      offset: Tokens.shadowFloatOffset,
                      blurRadius: Tokens.shadowFloatBlur,
                    ),
                  ],
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    for (var i = 0; i < items.length; i++)
                      _NavButton(
                        spec: items[i],
                        selected: navigationShell.currentIndex == i,
                        onTap: () => navigationShell.goBranch(
                          i,
                          initialLocation: i == navigationShell.currentIndex,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NavSpec {
  const _NavSpec(this.icon, this.label);
  final IconData icon;
  final String label;
}

class _NavButton extends StatelessWidget {
  const _NavButton({
    required this.spec,
    required this.selected,
    required this.onTap,
  });

  final _NavSpec spec;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      label: spec.label,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: Tokens.motionSheet),
          curve: Curves.easeOut,
          width: 46,
          height: 46,
          decoration: BoxDecoration(
            // Active: primary (petrol) circle. Inactive: no circle.
            color: selected ? Tokens.petrol.withAlpha(120) : Colors.transparent,
            shape: BoxShape.circle,
          ),
          child: Icon(
            spec.icon,
            fill: selected ? 1 : 0,
            size: 24,
            color: Colors.white, // white icon in both states
          ),
        ),
      ),
    );
  }
}

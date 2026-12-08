import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_gradients.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_shadows.dart';
import '../../../theme/app_text.dart';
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
      bottomNavigationBar: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: Tokens.sSm),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sXl,
            0,
            Tokens.sXl,
            Tokens.sXs,
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
              child: Container(
                height: 60,
                padding: const EdgeInsets.all(Tokens.sXs + 2),
                decoration: BoxDecoration(
                  // Frosted white pill on the mint canvas; content blurs through.
                  color: Tokens.surface.withValues(alpha: 0.88),
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  border: Border.all(color: Tokens.line),
                  boxShadow: AppShadows.float,
                ),
                child: Row(
                  children: [
                    for (var i = 0; i < items.length; i++)
                      Expanded(
                        flex: navigationShell.currentIndex == i ? 5 : 3,
                        child: _NavButton(
                          spec: items[i],
                          selected: navigationShell.currentIndex == i,
                          onTap: () => navigationShell.goBranch(
                            i,
                            initialLocation: i == navigationShell.currentIndex,
                          ),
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
    // Active tab = the dashboard's teal→emerald pill with icon + label;
    // inactive tabs are a quiet slate icon.
    return Semantics(
      button: true,
      selected: selected,
      label: spec.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: Tokens.motionSheet),
          curve: Curves.easeOutCubic,
          decoration: BoxDecoration(
            gradient: selected ? AppGradients.primary : null,
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
          ),
          alignment: Alignment.center,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                spec.icon,
                fill: selected ? 1 : 0,
                size: 22,
                color: selected ? Colors.white : Tokens.slate,
              ),
              if (selected) ...[
                const SizedBox(width: Tokens.sXs + 2),
                Flexible(
                  child: Text(
                    spec.label,
                    maxLines: 1,
                    overflow: TextOverflow.fade,
                    softWrap: false,
                    style: AppText.caption.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

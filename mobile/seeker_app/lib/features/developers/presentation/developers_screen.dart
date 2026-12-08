import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/developers_controller.dart';
import 'developer_detail_screen.dart';
import 'widgets/developer_card.dart';

/// Find-a-developer page: a searchable list of development companies.
/// Tapping one opens its profile with the properties it offers.
class DevelopersScreen extends ConsumerWidget {
  const DevelopersScreen({super.key});

  static const String path = '/developers';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final developersAsync = ref.watch(developersProvider);

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: l.toolFindDevelopers),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Tokens.sLg,
                Tokens.sSm,
                Tokens.sLg,
                Tokens.sMd,
              ),
              child: _SearchField(
                hint: l.developerSearchHint,
                onChanged: (q) =>
                    ref.read(developersProvider.notifier).search(q),
              ),
            ),
            Expanded(
              child: developersAsync.when(
                skipLoadingOnReload: true,
                data: (developers) => developers.isEmpty
                    ? EmptyState(
                        icon: AppIcons.developers,
                        title: l.developersNoResults,
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(
                          Tokens.sLg,
                          0,
                          Tokens.sLg,
                          Tokens.s3xl,
                        ),
                        itemCount: developers.length,
                        separatorBuilder: (_, _) =>
                            const SizedBox(height: Tokens.sLg),
                        itemBuilder: (context, i) => DeveloperCard(
                          developer: developers[i],
                          onTap: () => context.push(
                            '${DeveloperDetailScreen.path}/${developers[i].id}',
                            extra: developers[i],
                          ),
                        ),
                      ),
                loading: () => const Center(
                  child: CircularProgressIndicator(color: Tokens.petrol),
                ),
                error: (_, _) => EmptyState(
                  icon: AppIcons.error,
                  title: context.l10n.loadErrorTitle,
                  message: context.l10n.loadErrorMsg,
                  actionLabel: context.l10n.retry,
                  onAction: () => ref.invalidate(developersProvider),
                ),
              ),
            ),
          ],
        ),
      ),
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

class _SearchField extends StatelessWidget {
  const _SearchField({required this.hint, required this.onChanged});
  final String hint;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return GlassSurface(
      borderRadius: Tokens.radiusFull,
      child: SizedBox(
        height: 52,
        child: Row(
          children: [
            const SizedBox(width: Tokens.sLg),
            const Icon(AppIcons.search, color: Tokens.slate),
            const SizedBox(width: Tokens.sSm),
            Expanded(
              child: TextField(
                onChanged: onChanged,
                textInputAction: TextInputAction.search,
                textAlignVertical: TextAlignVertical.center,
                decoration: InputDecoration(
                  hintText: hint,
                  hintStyle: AppText.body.copyWith(color: Tokens.slate),
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  filled: false,
                  isCollapsed: true,
                  contentPadding: EdgeInsets.zero,
                ),
              ),
            ),
            const SizedBox(width: Tokens.sLg),
          ],
        ),
      ),
    );
  }
}

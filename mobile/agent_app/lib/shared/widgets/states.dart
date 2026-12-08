import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// Loading / empty / error states. Empty and error are scrollable so they work
/// inside RefreshIndicator (pull to retry).
class LoadingView extends StatelessWidget {
  const LoadingView({super.key});
  @override
  Widget build(BuildContext context) => const Center(
    child: Padding(
      padding: EdgeInsets.all(Tokens.s3xl),
      child: CircularProgressIndicator(strokeWidth: 2.5),
    ),
  );
}

class EmptyView extends StatelessWidget {
  const EmptyView({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.action,
    this.scrollable = true,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? action;
  final bool scrollable;

  @override
  Widget build(BuildContext context) {
    final body = Padding(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.s3xl, vertical: Tokens.s4xl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(Tokens.sLg),
            decoration: BoxDecoration(color: AppColors.tint(Tokens.petrol, 0.08), shape: BoxShape.circle),
            child: Icon(icon, size: AppSizes.iconEmpty - Tokens.sLg, color: Tokens.petrol),
          ),
          const SizedBox(height: Tokens.sLg),
          Text(title, style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700), textAlign: TextAlign.center),
          if (subtitle != null) ...[
            const SizedBox(height: Tokens.sXs),
            Text(subtitle!, style: AppText.body.copyWith(color: Tokens.slate), textAlign: TextAlign.center),
          ],
          if (action != null) ...[const SizedBox(height: Tokens.sLg), action!],
        ],
      ),
    );
    if (!scrollable) return Center(child: body);
    return ListView(physics: const AlwaysScrollableScrollPhysics(), children: [body]);
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, required this.onRetry, this.scrollable = true});
  final String message;
  final VoidCallback onRetry;
  final bool scrollable;

  @override
  Widget build(BuildContext context) => EmptyView(
    icon: AppIcons.error,
    title: 'تعذّر التحميل',
    subtitle: message,
    scrollable: scrollable,
    action: OutlinedButton.icon(
      onPressed: onRetry,
      icon: const Icon(AppIcons.refresh, size: AppSizes.iconSm),
      label: const Text('إعادة المحاولة'),
    ),
  );
}

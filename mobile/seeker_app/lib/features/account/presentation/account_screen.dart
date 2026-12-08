import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../core/locale/locale_controller.dart';
import '../../../core/support.dart';
import '../../../core/units/area_unit.dart';
import '../../../core/units/unit_controller.dart';
import '../../about/presentation/about_screen.dart';
import '../../alerts/presentation/alerts_screen.dart';
import '../../auth/controller/auth_controller.dart';
import '../../auth/presentation/auth_screen.dart';
import '../../brokers/presentation/brokers_screen.dart';
import '../../developers/presentation/developers_screen.dart';
import 'change_number_screen.dart';
import '../../legal/legal_screen.dart';
import '../../notifications/presentation/notifications_screen.dart';
import '../../support/presentation/support_screen.dart';
import '../../viewings/presentation/my_viewings_screen.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';

/// Account tab (الحساب / Account). Settings + feature shortcuts.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  static const String path = '/account';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final locale = ref.watch(localeProvider);
    final unit = ref.watch(unitProvider);
    final user = ref.watch(authControllerProvider).asData?.value;
    void soon() => ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(l.comingSoon)));

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            Tokens.sMd,
            Tokens.sLg,
            96,
          ),
          children: [
            Text(l.accountTitle, style: AppText.displayS),
            const SizedBox(height: Tokens.sLg),
            if (user == null)
              _SignInCard(
                subtitle: l.signInSubtitle,
                onTap: () => context.push(AuthScreen.path),
              )
            else
              _SignedInCard(
                phone: user.phone,
                subtitle: l.signedIn,
                onSignOut: () =>
                    ref.read(authControllerProvider.notifier).signOut(),
              ),
            if (user != null) ...[
              const SizedBox(height: Tokens.s2xl),
              _Group(
                children: [
                  _SettingRow(
                    icon: AppIcons.calendar,
                    label: l.myViewings,
                    onTap: () => context.push(MyViewingsScreen.path),
                  ),
                  _SettingRow(
                    icon: AppIcons.user,
                    label: l.editName,
                    value: user.name,
                    onTap: () => _editName(context, ref, user.name),
                  ),
                  _SettingRow(
                    icon: AppIcons.call,
                    label: l.changeNumber,
                    onTap: () => context.push(ChangeNumberScreen.path),
                  ),
                ],
              ),
              const SizedBox(height: Tokens.s2xl),
              _Group(
                children: [
                  _SettingRow(
                    icon: AppIcons.delete,
                    label: l.deleteAccount,
                    danger: true,
                    onTap: () => _deleteAccount(context, ref),
                  ),
                ],
              ),
            ],
            const SizedBox(height: Tokens.s2xl),
            _Group(
              children: [
                _SettingRow(
                  icon: AppIcons.language,
                  label: l.prefLanguage,
                  value: locale.languageCode == 'ar'
                      ? l.valueArabic
                      : l.valueEnglish,
                  onTap: () => _pickLanguage(context, ref),
                ),
                _SettingRow(
                  icon: AppIcons.unit,
                  label: l.prefUnit,
                  value: unit == AreaUnit.imperial
                      ? l.valueImperial
                      : l.valueMetric,
                  onTap: () => _pickUnit(context, ref),
                ),
                _SettingRow(
                  icon: AppIcons.bell,
                  label: l.prefNotifications,
                  onTap: () => context.push(NotificationsScreen.path),
                ),
              ],
            ),
            const SizedBox(height: Tokens.s2xl),
            _Group(
              children: [
                _SettingRow(
                  icon: AppIcons.broker,
                  label: l.toolFindBroker,
                  onTap: () => context.push(BrokersScreen.path),
                ),
                _SettingRow(
                  icon: AppIcons.savedAlerts,
                  label: l.toolSavedAlerts,
                  onTap: () => context.push(AlertsScreen.path),
                ),
                _SettingRow(
                  icon: AppIcons.developers,
                  label: l.toolFindDevelopers,
                  onTap: () => context.push(DevelopersScreen.path),
                ),
              ],
            ),
            const SizedBox(height: Tokens.s2xl),
            _Group(
              children: [
                _SettingRow(
                  icon: AppIcons.about,
                  label: l.aboutUs,
                  onTap: () => context.push(AboutScreen.path),
                ),
                _SettingRow(icon: AppIcons.rate, label: l.rateUs, onTap: soon),
                _SettingRow(
                  icon: AppIcons.help,
                  label: l.needHelp,
                  onTap: () => _help(context),
                ),
                _SettingRow(
                  icon: AppIcons.chat,
                  label: l.support,
                  onTap: () => context.push(SupportScreen.path),
                ),
                _SettingRow(
                  icon: AppIcons.privacy,
                  label: l.privacyPolicy,
                  onTap: () => context.push(
                    '${LegalScreen.path}/privacy',
                    extra: l.privacyPolicy,
                  ),
                ),
                _SettingRow(
                  icon: AppIcons.terms,
                  label: l.termsOfUse,
                  onTap: () => context.push(
                    '${LegalScreen.path}/terms',
                    extra: l.termsOfUse,
                  ),
                ),
              ],
            ),
            if (user == null) ...[
              const SizedBox(height: Tokens.s3xl),
              FilledButton(
                onPressed: () => context.push(AuthScreen.path),
                style: FilledButton.styleFrom(
                  backgroundColor: Tokens.petrol,
                  minimumSize: const Size.fromHeight(56),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  ),
                ),
                child: Text(
                  l.createAccountLogin,
                  style: AppText.bodyL.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _editName(
    BuildContext context,
    WidgetRef ref,
    String? current,
  ) async {
    final l = context.l10n;
    final controller = TextEditingController(text: current ?? '');
    final messenger = ScaffoldMessenger.of(context);
    final name = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: Tokens.surface,
        title: Text(l.editName, style: AppText.title),
        content: TextField(
          controller: controller,
          autofocus: true,
          style: AppText.body,
          decoration: InputDecoration(hintText: l.editNameHint),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: Text(l.cancel),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Tokens.petrol),
            onPressed: () =>
                Navigator.of(dialogContext).pop(controller.text.trim()),
            child: Text(l.save),
          ),
        ],
      ),
    );
    if (name == null || name.isEmpty) return;
    try {
      await ref.read(authControllerProvider.notifier).updateName(name);
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.nameUpdated)));
    } catch (_) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.actionFailed)));
    }
  }

  Future<void> _deleteAccount(BuildContext context, WidgetRef ref) async {
    final l = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: Tokens.surface,
        title: Text(l.deleteAccount, style: AppText.title),
        content: Text(
          l.deleteAccountWarning,
          style: AppText.body.copyWith(color: Tokens.slate, height: 1.6),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l.cancel),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Tokens.flag),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(l.deleteAccountConfirm),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await ref.read(authControllerProvider.notifier).deleteAccount();
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.deleteAccountDone)));
    } catch (_) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.actionFailed)));
    }
  }

  void _pickLanguage(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final current = ref.read(localeProvider).languageCode;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Tokens.surface,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusL),
        ),
      ),
      builder: (sheetContext) => SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            0,
            Tokens.sLg,
            Tokens.sLg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.chooseLanguage, style: AppText.title),
              const SizedBox(height: Tokens.sLg),
              _LangTile(
                label: l.valueArabic,
                selected: current == 'ar',
                onTap: () {
                  ref
                      .read(localeProvider.notifier)
                      .setLocale(const Locale('ar'));
                  Navigator.of(sheetContext).pop();
                },
              ),
              _LangTile(
                label: l.valueEnglish,
                selected: current == 'en',
                onTap: () {
                  ref
                      .read(localeProvider.notifier)
                      .setLocale(const Locale('en'));
                  Navigator.of(sheetContext).pop();
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _pickUnit(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final current = ref.read(unitProvider);
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Tokens.surface,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusL),
        ),
      ),
      builder: (sheetContext) => SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            0,
            Tokens.sLg,
            Tokens.sLg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.chooseUnit, style: AppText.title),
              const SizedBox(height: Tokens.sLg),
              _LangTile(
                label: l.valueMetric,
                selected: current == AreaUnit.metric,
                onTap: () {
                  ref.read(unitProvider.notifier).setUnit(AreaUnit.metric);
                  Navigator.of(sheetContext).pop();
                },
              ),
              _LangTile(
                label: l.valueImperial,
                selected: current == AreaUnit.imperial,
                onTap: () {
                  ref.read(unitProvider.notifier).setUnit(AreaUnit.imperial);
                  Navigator.of(sheetContext).pop();
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// "Need help?" → choose WhatsApp chat or a phone call. Both open directly.
  void _help(BuildContext context) {
    final l = context.l10n;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Tokens.surface,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusL),
        ),
      ),
      builder: (sheetContext) => SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            0,
            Tokens.sLg,
            Tokens.sLg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.needHelp, style: AppText.title),
              const SizedBox(height: Tokens.sLg),
              _HelpTile(
                icon: AppIcons.whatsapp,
                color: Tokens.gain,
                label: l.helpWhatsapp,
                subtitle: Fmt.iso(Support.phoneDisplay),
                onTap: () {
                  Navigator.of(sheetContext).pop();
                  _launch(
                    context,
                    Uri.parse('https://wa.me/${Support.whatsappNumber}'),
                  );
                },
              ),
              const SizedBox(height: Tokens.sSm),
              _HelpTile(
                icon: AppIcons.call,
                color: Tokens.petrol,
                label: l.helpCall,
                subtitle: Fmt.iso(Support.phoneDisplay),
                onTap: () {
                  Navigator.of(sheetContext).pop();
                  _launch(context, Uri.parse('tel:${Support.phoneE164}'));
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _launch(BuildContext context, Uri uri) async {
    final messenger = ScaffoldMessenger.of(context);
    final label = context.l10n.helpLaunchError;
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(label)));
    }
  }
}

class _HelpTile extends StatelessWidget {
  const _HelpTile({
    required this.icon,
    required this.color,
    required this.label,
    required this.subtitle,
    required this.onTap,
  });
  final IconData icon;
  final Color color;
  final String label;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Tokens.paper,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Row(
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: color.withValues(alpha: 0.12),
                child: Icon(icon, size: 22, color: color),
              ),
              const SizedBox(width: Tokens.sLg),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: AppText.bodyL.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(subtitle, style: AppText.caption),
                  ],
                ),
              ),
              const Icon(AppIcons.chevron, size: 18, color: Tokens.slate),
            ],
          ),
        ),
      ),
    );
  }
}

class _LangTile extends StatelessWidget {
  const _LangTile({
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.sSm),
      child: Material(
        color: selected ? Tokens.petrol.withValues(alpha: 0.10) : Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        child: InkWell(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(Tokens.sLg),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    label,
                    style: AppText.bodyL.copyWith(
                      fontWeight: FontWeight.w600,
                      color: selected ? Tokens.petrol : Tokens.ink,
                    ),
                  ),
                ),
                if (selected)
                  const Icon(Icons.check, color: Tokens.petrol, size: 22),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SignInCard extends StatelessWidget {
  const _SignInCard({required this.subtitle, required this.onTap});
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Row(
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: Tokens.petrol.withValues(alpha: 0.10),
                child: const Icon(
                  AppIcons.user,
                  size: 30,
                  color: Tokens.petrol,
                ),
              ),
              const SizedBox(width: Tokens.sLg),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.l10n.createAccountLogin,
                      style: AppText.bodyL.copyWith(
                        color: Tokens.petrol,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(subtitle, style: AppText.caption, maxLines: 2),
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

class _SignedInCard extends StatelessWidget {
  const _SignedInCard({
    required this.phone,
    required this.subtitle,
    required this.onSignOut,
  });
  final String phone;
  final String subtitle;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 28,
            backgroundColor: Tokens.petrol.withValues(alpha: 0.10),
            child: const Icon(AppIcons.user, size: 30, color: Tokens.petrol),
          ),
          const SizedBox(width: Tokens.sLg),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  Fmt.iso(phone),
                  style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(subtitle, style: AppText.caption),
              ],
            ),
          ),
          TextButton(
            onPressed: onSignOut,
            child: Text(
              context.l10n.signOut,
              style: AppText.body.copyWith(
                color: Tokens.petrol,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Group extends StatelessWidget {
  const _Group({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < children.length; i++) {
      rows.add(children[i]);
      if (i != children.length - 1) {
        rows.add(
          const Padding(
            padding: EdgeInsetsDirectional.only(start: 52),
            child: Divider(height: 1),
          ),
        );
      }
    }
    return Container(
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(children: rows),
    );
  }
}

class _SettingRow extends StatelessWidget {
  const _SettingRow({
    required this.icon,
    required this.label,
    this.value,
    this.onTap,
    this.danger = false,
  });

  final IconData icon;
  final String label;
  final String? value;
  final VoidCallback? onTap;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final tint = danger ? Tokens.flag : Tokens.petrol;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.sLg,
          vertical: Tokens.sLg,
        ),
        child: Row(
          children: [
            Icon(icon, size: 22, color: tint),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: Text(
                label,
                style: AppText.body.copyWith(color: danger ? Tokens.flag : null),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            if (value != null) ...[
              const SizedBox(width: Tokens.sSm),
              Text(value!, style: AppText.caption),
            ],
            const SizedBox(width: Tokens.sXs),
            const Icon(AppIcons.chevron, size: 18, color: Tokens.slate),
          ],
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'agents_controller.dart';
import 'lead.dart';
import 'leads_controller.dart';

/// Bottom sheet to assign a lead to an agency staff member (or unassign).
Future<void> showAssignPicker(BuildContext context, WidgetRef ref, Lead lead) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: Colors.transparent,
    showDragHandle: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(Tokens.radiusL)),
    ),
    builder: (sheetCtx) => Consumer(
      builder: (sheetCtx, sheetRef, _) {
        final agents = sheetRef.watch(agentsProvider);
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              Tokens.sLg,
              0,
              Tokens.sLg,
              Tokens.sLg,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.only(bottom: Tokens.sMd),
                  child: Text('إسناد العميل إلى', style: AppText.title),
                ),
                agents.when(
                  loading: () => const Padding(
                    padding: EdgeInsets.all(Tokens.sLg),
                    child: Center(
                      child: CircularProgressIndicator(color: Tokens.petrol),
                    ),
                  ),
                  error: (_, _) => Text(
                    'تعذّر تحميل الفريق',
                    style: AppText.caption.copyWith(color: Tokens.slate),
                  ),
                  data: (list) => Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _Row(
                        label: 'بدون مسؤول',
                        selected: lead.assignedAgentId == null,
                        icon: AppIcons.user,
                        onTap: () async {
                          HapticFeedback.selectionClick();
                          Navigator.of(sheetCtx).pop();
                          await ref
                              .read(leadsProvider.notifier)
                              .assignAgent(lead.id, null);
                        },
                      ),
                      ...list.map(
                        (a) => _Row(
                          label: a.name ?? 'عضو',
                          sub: a.isOwner ? 'المالك' : 'وكيل',
                          selected: lead.assignedAgentId == a.id,
                          icon: AppIcons.user,
                          onTap: () async {
                            HapticFeedback.selectionClick();
                            Navigator.of(sheetCtx).pop();
                            await ref
                                .read(leadsProvider.notifier)
                                .assignAgent(lead.id, a.id);
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    ),
  );
}

class _Row extends StatelessWidget {
  const _Row({
    required this.label,
    required this.selected,
    required this.icon,
    required this.onTap,
    this.sub,
  });
  final String label;
  final String? sub;
  final bool selected;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.sSm),
      child: Material(
        color: selected
            ? Tokens.petrol.withValues(alpha: 0.10)
            : Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        child: InkWell(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: 52),
            padding: const EdgeInsets.symmetric(
              horizontal: Tokens.sLg,
              vertical: Tokens.sMd,
            ),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 16,
                  backgroundColor: Tokens.petrol.withValues(alpha: 0.12),
                  child: Icon(icon, size: 18, color: Tokens.petrol),
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Text(
                    label,
                    style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
                if (sub != null)
                  Text(
                    sub!,
                    style: AppText.micro.copyWith(color: Tokens.slate),
                  ),
                if (selected) ...[
                  const SizedBox(width: Tokens.sSm),
                  const Icon(AppIcons.check, size: 18, color: Tokens.petrol),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

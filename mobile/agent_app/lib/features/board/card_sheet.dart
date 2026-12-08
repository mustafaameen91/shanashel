import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/tokens.g.dart';
import '../clients/client_screen.dart';
import '../leads/lead_actions.dart';
import '../leads/lead_detail_screen.dart';
import '../leads/leads_controller.dart';
import '../whatsapp/whatsapp.dart';
import 'board_controller.dart';

/// Card menu: the non-drag way to do everything on a card (web card menu).
Future<void> showCardSheet(BuildContext context, WidgetRef ref, {required BoardCard card, required BoardData board}) async {
  final user = ref.read(authProvider).asData?.value;
  final col = board.columnOf(card.stageId);
  final won = board.columns.where((c) => c.stage.isWon).firstOrNull?.stage;
  final closed = col != null && (col.stage.isWon || col.stage.isLost);
  final track = board.track;

  // Each action closes the sheet first, then runs on the board's context.
  void run(BuildContext sheet, Future<void> Function() f) {
    Navigator.pop(sheet);
    f();
  }

  await showAppSheet<void>(context, (sheet) => SheetBody(
    title: card.client.name,
    subtitle: [col?.stage.name, card.subject].whereType<String>().join(' · '),
    children: [
      if (card.client.phone.isNotEmpty) ...[
        ContactButtons(name: card.client.name, phone: card.client.phone),
        const SizedBox(height: Tokens.sSm),
      ],
      Row(
        children: [
          const Icon(AppIcons.star, size: AppSizes.iconMd, color: Tokens.ink),
          const SizedBox(width: Tokens.sMd),
          const Expanded(child: Text('الأولوية')),
          StarsRow(
            stars: card.stars,
            size: AppSizes.iconLg,
            onChanged: (v) => run(sheet, () async {
              ref.read(boardProvider(track).notifier).local(card.id, (c) => c.copyWith(stars: v));
              await guarded(context, () => LeadApi(ref).patch(card.id, {'stars': v}));
            }),
          ),
        ],
      ),
      const Divider(height: Tokens.sLg),
      SheetAction(
        icon: AppIcons.open,
        label: 'فتح الطلب',
        onTap: () => run(sheet, () async => context.push(LeadDetailScreen.pathFor(card.id))),
      ),
      if (card.client.id.isNotEmpty)
        SheetAction(
          icon: AppIcons.user,
          label: 'فتح ملف العميل',
          onTap: () => run(sheet, () async => context.push(ClientScreen.pathFor(card.client.id))),
        ),
      SheetAction(
        icon: AppIcons.board,
        label: 'نقل إلى مرحلة',
        onTap: () => run(sheet, () => showStagePicker(context, ref, leadId: card.id, track: track, currentStageId: card.stageId)),
      ),
      if (!closed && won != null)
        SheetAction(
          icon: AppIcons.won,
          color: Tokens.gain,
          label: 'تسجيل كفوز (${won.name})',
          onTap: () => run(sheet, () => moveLeadFlow(
            context,
            ref,
            leadId: card.id,
            track: track,
            target: won,
            optimistic: () => ref.read(boardProvider(track).notifier).local(card.id, (c) => c.copyWith(stageId: won.id)),
          )),
        ),
      if (col == null || !col.stage.isLost)
        SheetAction(
          icon: AppIcons.lost,
          color: Tokens.flag,
          label: 'تسجيل كخسارة',
          onTap: () => run(sheet, () => markLostFlow(context, ref, leadId: card.id, track: track)),
        ),
      SheetAction(
        icon: AppIcons.edit,
        label: 'تعديل الصفقة (القيمة، الإغلاق، المشروع)',
        onTap: () => run(sheet, () => showEditLeadSheet(
          context,
          ref,
          LeadEditSeed(
            leadId: card.id,
            valueIqd: card.valueIqd,
            expectedClose: card.expectedClose,
            stars: card.stars,
            projectId: card.projectId,
            monthly: card.valueIsMonthly,
          ),
          dealOnly: true,
        )),
      ),
      if (!closed && card.pendingTransfer == null)
        SheetAction(
          icon: AppIcons.transfer,
          label: 'طلب تحويل لموظف آخر',
          onTap: () => run(sheet, () async {
            // The card doesn't carry the agent id; the lead does.
            final lead = await guarded(context, () => LeadApi(ref).fetch(card.id));
            if (lead == null || !context.mounted) return;
            await showTransferSheet(context, ref, leadId: card.id, track: track, currentAgentId: lead.lead.assignedAgentId);
          }),
        ),
      if (card.pendingTransfer?.canCancel == true)
        SheetAction(
          icon: AppIcons.close,
          color: Tokens.flag,
          label: 'إلغاء طلب التحويل إلى ${card.pendingTransfer!.toName}',
          onTap: () => run(sheet, () async {
            await guarded(
              context,
              () => LeadApi(ref).transferDecision(card.pendingTransfer!.id, 'cancel', leadId: card.id),
              success: 'أُلغي طلب التحويل',
            );
          }),
        ),
      if (user?.isManager == true)
        SheetAction(
          icon: AppIcons.assign,
          label: 'إعادة إسناد',
          onTap: () => run(sheet, () async {
            final lead = await guarded(context, () => LeadApi(ref).fetch(card.id));
            if (lead == null || !context.mounted) return;
            await showAssignSheet(context, ref, leadId: card.id, track: track, currentAgentId: lead.lead.assignedAgentId);
          }),
        ),
      SheetAction(
        icon: AppIcons.note,
        label: 'إضافة نشاط أو متابعة',
        onTap: () => run(sheet, () => showAddActivitySheet(context, ref, leadId: card.id)),
      ),
    ],
  ));
}


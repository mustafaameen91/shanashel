import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'board_controller.dart';

/// One deal card (web board card): client, subject, value, stars, days in stage,
/// freshness, overdue follow-up, waiting SLA, pending transfer.
class BoardCardView extends StatelessWidget {
  const BoardCardView({super.key, required this.card, required this.showAgent, this.onTap, this.lifted = false});
  final BoardCard card;
  final bool showAgent;
  final VoidCallback? onTap;
  final bool lifted;

  @override
  Widget build(BuildContext context) {
    final fresh = AppColors.freshness(card.freshness);
    final age = AppColors.stageAge(card.daysInStage);
    final now = DateTime.now().millisecondsSinceEpoch;
    final slaLate = card.slaDueAtMillis != null && card.slaDueAtMillis! < now;
    return AppCard(
      radius: Tokens.radiusL,
      padding: const EdgeInsets.all(Tokens.sMd),
      onTap: onTap,
      borderColor: lifted ? Tokens.petrol : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  card.client.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              StarsRow(stars: card.stars, size: AppSizes.iconXs),
            ],
          ),
          if (card.client.phone.isNotEmpty)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Ltr(Fmt.phone(card.client.phone), style: AppText.caption),
            ),
          if (card.subject != null) IconLine(AppIcons.project, card.subject!),
          if (card.valueIqd != null) ...[
            const SizedBox(height: Tokens.sXs),
            Text(
              card.valueIsMonthly ? '${Fmt.iqdShort(card.valueIqd!)} شهرياً' : Fmt.iqdShort(card.valueIqd!),
              style: AppText.body.copyWith(fontWeight: FontWeight.w700, color: Tokens.petrolDeep),
            ),
          ],
          if (card.tags.isNotEmpty) ...[
            const SizedBox(height: Tokens.sXs),
            Wrap(
              spacing: Tokens.sXs,
              runSpacing: Tokens.sXs,
              children: [for (final t in card.tags.take(3)) ToneBadge(t.name, tagColor(t.colorKey))],
            ),
          ],
          const SizedBox(height: Tokens.sSm),
          Row(
            children: [
              Icon(AppIcons.time, size: AppSizes.iconXs, color: age),
              const SizedBox(width: Tokens.sXs),
              Text(
                card.daysInStage == 0 ? 'اليوم في المرحلة' : '${card.daysInStage} يوم في المرحلة',
                style: AppText.caption.copyWith(color: age, fontWeight: card.daysInStage >= 3 ? FontWeight.w700 : null),
              ),
              const Spacer(),
              Tooltip(
                message: 'آخر تواصل مع العميل',
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Dot(fresh),
                    const SizedBox(width: Tokens.sXs),
                    Text(
                      card.lastActivityAtMillis == null ? 'لا تواصل' : Fmt.ago(card.lastActivityAtMillis!),
                      style: AppText.caption.copyWith(color: fresh == Tokens.slate ? Tokens.slate : fresh),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (slaLate) const IconLine(AppIcons.sla, 'تجاوز مهلة الرد الأول', color: Tokens.flag),
          if (card.followUpLate) const IconLine(AppIcons.followup, 'متابعة متأخرة', color: Tokens.amber),
          if (card.lostReason != null) IconLine(AppIcons.lost, card.lostReason!, color: Tokens.flag),
          if (card.pendingTransfer != null)
            IconLine(AppIcons.transfer, 'بانتظار الموافقة ← ${card.pendingTransfer!.toName}', color: Tokens.amber),
          if (showAgent) IconLine(AppIcons.user, card.agentName ?? 'غير مُسند'),
        ],
      ),
    );
  }
}

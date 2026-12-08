import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'lead.dart';
import 'lead_stage.dart';
import 'leads_controller.dart';

/// Bottom sheet to move a lead to another pipeline stage. Reliable one-handed
/// alternative to drag-and-drop.
Future<void> showStagePicker(
  BuildContext context,
  WidgetRef ref,
  Lead lead,
  List<LeadStage> stages,
) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: Colors.transparent,
    showDragHandle: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(Tokens.radiusL)),
    ),
    builder: (sheetCtx) => SafeArea(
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
              child: Text('نقل العميل إلى مرحلة', style: AppText.title),
            ),
            ...stages.map((s) {
              final current = s.id == lead.stageId;
              return Padding(
                padding: const EdgeInsets.only(bottom: Tokens.sSm),
                child: Material(
                  color: current
                      ? s.color.withValues(alpha: 0.12)
                      : Tokens.surface,
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(Tokens.radiusM),
                    onTap: current
                        ? null
                        : () async {
                            HapticFeedback.selectionClick();
                            Navigator.of(sheetCtx).pop();
                            await ref
                                .read(leadsProvider.notifier)
                                .moveToStage(lead.id, s.id);
                          },
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 52),
                      padding: const EdgeInsets.symmetric(
                        horizontal: Tokens.sLg,
                        vertical: Tokens.sMd,
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 12,
                            height: 12,
                            decoration: BoxDecoration(
                              color: s.color,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: Tokens.sMd),
                          Expanded(
                            child: Text(
                              s.name,
                              style: AppText.body.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          if (s.isWon)
                            const Icon(
                              AppIcons.won,
                              size: 18,
                              color: Tokens.gain,
                            ),
                          if (s.isLost)
                            const Icon(
                              AppIcons.lost,
                              size: 18,
                              color: Tokens.flag,
                            ),
                          if (current) ...[
                            const SizedBox(width: 6),
                            const Icon(
                              AppIcons.check,
                              size: 18,
                              color: Tokens.petrol,
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }),
          ],
        ),
      ),
    ),
  );
}

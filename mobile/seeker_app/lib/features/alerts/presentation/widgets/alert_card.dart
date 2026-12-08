import 'package:flutter/material.dart';

import '../../../../core/l10n/l10n.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';
import '../../domain/saved_alert.dart';

/// A saved alert row: who is tracked, its type, the notification frequency,
/// and a delete action.
class AlertCard extends StatelessWidget {
  const AlertCard({super.key, required this.alert, this.onDelete});

  final SavedAlert alert;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      padding: const EdgeInsets.all(Tokens.sMd),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        children: [
          _avatar(),
          const SizedBox(width: Tokens.sMd),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  alert.targetName,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Row(
                  children: [
                    Icon(alert.type.icon, size: 13, color: Tokens.slate),
                    const SizedBox(width: 4),
                    Text(
                      '${alert.type.label(l)} · ${l.alertNewProperties}',
                      style: AppText.caption,
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: Tokens.sSm),
          _freqPill(l),
          IconButton(
            onPressed: onDelete,
            visualDensity: VisualDensity.compact,
            icon: const Icon(AppIcons.delete, size: 20, color: Tokens.slate),
          ),
        ],
      ),
    );
  }

  Widget _avatar() {
    final image = alert.targetImage;
    if (image != null && image.isNotEmpty) {
      return CircleAvatar(
        radius: 22,
        backgroundColor: Tokens.line,
        backgroundImage: NetworkImage(image),
      );
    }
    return CircleAvatar(
      radius: 22,
      backgroundColor: Tokens.petrol.withValues(alpha: 0.10),
      child: Icon(alert.type.icon, size: 22, color: Tokens.petrol),
    );
  }

  Widget _freqPill(AppLocalizations l) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 4),
      decoration: BoxDecoration(
        color: Tokens.petrol.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Text(
        alert.frequency.label(l),
        style: AppText.micro.copyWith(
          color: Tokens.petrol,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

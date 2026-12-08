import 'dart:async';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// Live SLA countdown (web lead list): bar drains green → amber → red, ticks every 30s.
class SlaBar extends StatefulWidget {
  const SlaBar({super.key, required this.startMillis, required this.dueMillis});
  final int startMillis;
  final int dueMillis;

  @override
  State<SlaBar> createState() => _SlaBarState();
}

class _SlaBarState extends State<SlaBar> {
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 30), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now().millisecondsSinceEpoch;
    final total = (widget.dueMillis - widget.startMillis).clamp(1, 1 << 62);
    final left = widget.dueMillis - now;
    final ratio = (left / total).clamp(0.0, 1.0);
    final color = left <= 0 ? Tokens.flag : (ratio < 0.34 ? Tokens.amber : Tokens.gain);
    final mins = (left.abs() / 60000).ceil();
    final label = left <= 0
        ? 'تجاوز مهلة الرد بـ ${_human(mins)}'
        : '${_human(mins)} متبقية للرد';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(Tokens.radiusFull),
          child: Stack(
            children: [
              Container(height: AppSizes.slaBar, color: AppColors.tint(color, 0.18)),
              FractionallySizedBox(
                alignment: AlignmentDirectional.centerStart,
                widthFactor: left <= 0 ? 1 : ratio,
                child: Container(height: AppSizes.slaBar, color: color),
              ),
            ],
          ),
        ),
        const SizedBox(height: Tokens.sXs),
        Text(label, style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w600)),
      ],
    );
  }

  static String _human(int mins) {
    if (mins < 60) return '$mins دقيقة';
    if (mins < 1440) return '${(mins / 60).floor()} ساعة';
    return '${(mins / 1440).floor()} يوم';
  }
}

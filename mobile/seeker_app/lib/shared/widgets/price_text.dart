import 'package:flutter/material.dart';

import '../../core/format/fmt.dart';
import '../../core/l10n/l10n.dart';
import '../../theme/app_text.dart';

/// Price display. The largest type on a listing card (BUILD-DOC 7.1).
/// Number is bidi-isolated so it never renders backwards in RTL; currency label
/// is localized (IQD / د.ع).
class PriceText extends StatelessWidget {
  const PriceText({
    super.key,
    required this.amount,
    required this.currency,
    this.style,
  });

  final num amount;
  final String currency;
  final TextStyle? style;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final label = currency.toUpperCase() == 'USD'
        ? l.currencyUsd
        : l.currencyIqd;
    return Text(
      '${Fmt.number(amount)} $label',
      style: style ?? AppText.displayS,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
    );
  }
}

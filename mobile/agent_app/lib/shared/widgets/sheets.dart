import 'package:flutter/material.dart';

import '../../core/errors.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'ui.dart';

/// Floating message; errors in red.
void toast(BuildContext context, String message, {bool error = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  if (m == null) return;
  m
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message), backgroundColor: error ? Tokens.flag : null));
}

/// Runs [action]; on failure shows the Arabic error and returns null.
Future<T?> guarded<T>(BuildContext context, Future<T> Function() action, {String? success}) async {
  try {
    final r = await action();
    if (success != null && context.mounted) toast(context, success);
    return r;
  } catch (e) {
    if (context.mounted) toast(context, errorText(e), error: true);
    return null;
  }
}

/// Bottom sheet that grows with the keyboard and caps at 90% height.
Future<T?> showAppSheet<T>(BuildContext context, WidgetBuilder builder) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * AppSizes.sheetMaxHeightFactor),
  builder: (ctx) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
    child: builder(ctx),
  ),
);

/// Standard sheet body: title, optional subtitle, scrollable content.
class SheetBody extends StatelessWidget {
  const SheetBody({super.key, required this.title, required this.children, this.subtitle});
  final String title;
  final String? subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.sXl),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(title, style: AppText.title),
        if (subtitle != null) ...[
          const SizedBox(height: Tokens.sXs),
          Text(subtitle!, style: AppText.caption),
        ],
        const SizedBox(height: Tokens.sLg),
        ...children,
      ],
    ),
  );
}

/// Tappable row inside an action sheet.
class SheetAction extends StatelessWidget {
  const SheetAction({super.key, required this.icon, required this.label, required this.onTap, this.color = Tokens.ink, this.trailing});
  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final Color color;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => InkWell(
    borderRadius: BorderRadius.circular(AppSizes.controlRadius),
    onTap: onTap,
    child: ConstrainedBox(
      constraints: const BoxConstraints(minHeight: AppSizes.touch + 4),
      child: Row(
        children: [
          Icon(icon, size: AppSizes.iconMd, color: onTap == null ? Tokens.line : color),
          const SizedBox(width: Tokens.sMd),
          Expanded(
            child: Text(
              label,
              style: AppText.body.copyWith(color: onTap == null ? Tokens.slate : color, fontWeight: FontWeight.w600),
            ),
          ),
          ?trailing,
        ],
      ),
    ),
  );
}

/// Asks for text (reason / note). Returns null on cancel. [minLength] > 0 makes it required.
Future<String?> askText(
  BuildContext context, {
  required String title,
  required String label,
  String? subtitle,
  String confirmLabel = 'حفظ',
  int minLength = 0,
  int maxLength = 190,
  bool danger = false,
  String initial = '',
}) => showAppSheet<String>(context, (ctx) => _AskText(
  title: title,
  label: label,
  subtitle: subtitle,
  confirmLabel: confirmLabel,
  minLength: minLength,
  maxLength: maxLength,
  danger: danger,
  initial: initial,
));

class _AskText extends StatefulWidget {
  const _AskText({
    required this.title,
    required this.label,
    required this.subtitle,
    required this.confirmLabel,
    required this.minLength,
    required this.maxLength,
    required this.danger,
    required this.initial,
  });
  final String title, label, confirmLabel, initial;
  final String? subtitle;
  final int minLength, maxLength;
  final bool danger;

  @override
  State<_AskText> createState() => _AskTextState();
}

class _AskTextState extends State<_AskText> {
  late final _c = TextEditingController(text: widget.initial);
  String? _error;

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  void _submit() {
    final v = _c.text.trim();
    if (v.length < widget.minLength) {
      setState(() => _error = widget.minLength <= 1 ? 'هذا الحقل مطلوب' : 'اكتب ${widget.minLength} أحرف على الأقل');
      return;
    }
    Navigator.pop(context, v);
  }

  @override
  Widget build(BuildContext context) => SheetBody(
    title: widget.title,
    subtitle: widget.subtitle,
    children: [
      TextField(
        controller: _c,
        autofocus: true,
        minLines: 2,
        maxLines: 5,
        maxLength: widget.maxLength,
        decoration: InputDecoration(labelText: widget.label, errorText: _error),
        onChanged: (_) {
          if (_error != null) setState(() => _error = null);
        },
      ),
      const SizedBox(height: Tokens.sMd),
      widget.danger
          ? FilledButton(
              style: FilledButton.styleFrom(backgroundColor: Tokens.flag),
              onPressed: _submit,
              child: Text(widget.confirmLabel),
            )
          : GradientButton(label: widget.confirmLabel, onPressed: _submit),
    ],
  );
}

/// Yes/no confirmation.
Future<bool> confirmAction(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'تأكيد',
  bool danger = false,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (d) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actions: [
        TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('إلغاء')),
        FilledButton(
          style: danger ? FilledButton.styleFrom(backgroundColor: Tokens.flag) : null,
          onPressed: () => Navigator.pop(d, true),
          child: Text(confirmLabel),
        ),
      ],
    ),
  );
  return ok == true;
}

/// Date (and time unless [dateOnly]) picker. [future] restricts to now onwards.
Future<DateTime?> pickDateTime(BuildContext context, {DateTime? initial, bool dateOnly = false, bool future = true}) async {
  final now = DateTime.now();
  final init = initial ?? now.add(const Duration(days: 1));
  final d = await showDatePicker(
    context: context,
    initialDate: init.isBefore(now) && future ? now : init,
    firstDate: future ? DateTime(now.year, now.month, now.day) : DateTime(now.year - 2),
    lastDate: DateTime(now.year + 3),
  );
  if (d == null || dateOnly || !context.mounted) return d;
  final t = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(init));
  if (t == null) return null;
  return DateTime(d.year, d.month, d.day, t.hour, t.minute);
}

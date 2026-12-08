/// Display formatting. Numbers, prices, phones and dates use Western digits and
/// are rendered LTR by the caller (see `Ltr`).
class Fmt {
  Fmt._();

  static String _group(num v) {
    final s = v.round().abs().toString();
    final b = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) b.write(',');
      b.write(s[i]);
    }
    return (v < 0 ? '-' : '') + b.toString();
  }

  static String number(num v) => _group(v);

  /// Full IQD amount: "210,000,000 د.ع" (digits stay LTR inside the RTL line).
  static String iqd(num v) => '${_group(v)} د.ع';

  /// Compact IQD for cards: "210 مليون د.ع", "1.25 مليار د.ع".
  static String iqdShort(num v) {
    final a = v.abs();
    String t(double x) {
      final f = x.toStringAsFixed(x >= 100 ? 0 : (x >= 10 ? 1 : 2));
      return f.contains('.') ? f.replaceFirst(RegExp(r'\.?0+$'), '') : f;
    }
    if (a >= 1e9) return '${t(a / 1e9)} مليار د.ع';
    if (a >= 1e6) return '${t(a / 1e6)} مليون د.ع';
    if (a >= 1e3) return '${t(a / 1e3)} ألف د.ع';
    return '${_group(v)} د.ع';
  }

  static String _pad2(int n) => n.toString().padLeft(2, '0');

  static DateTime _d(int ms) => DateTime.fromMillisecondsSinceEpoch(ms);

  /// "2026/12/08"
  static String date(int ms) {
    final d = _d(ms);
    return '${d.year}/${_pad2(d.month)}/${_pad2(d.day)}';
  }

  /// "14:30"
  static String time(int ms) {
    final d = _d(ms);
    return '${_pad2(d.hour)}:${_pad2(d.minute)}';
  }

  /// "2026/12/08 14:30"
  static String dateTime(int ms) => '${date(ms)}  ${time(ms)}';

  /// ISO date "2026-12-08" (server expectedClose format).
  static String isoDate(DateTime d) => '${d.year}-${_pad2(d.month)}-${_pad2(d.day)}';

  /// Relative Arabic time ("منذ 5 د", "بعد 2 س").
  static String ago(int ms) {
    final diff = DateTime.now().difference(_d(ms));
    final future = diff.isNegative;
    final d = diff.abs();
    final String v;
    if (d.inMinutes < 1) return 'الآن';
    if (d.inMinutes < 60) {
      v = '${d.inMinutes} د';
    } else if (d.inHours < 24) {
      v = '${d.inHours} س';
    } else {
      v = '${d.inDays} يوم';
    }
    return future ? 'بعد $v' : 'منذ $v';
  }

  /// Response-time duration ("45 ث", "12 د", "3 س").
  static String duration(int seconds) {
    if (seconds < 60) return '$seconds ث';
    if (seconds < 3600) return '${(seconds / 60).round()} د';
    if (seconds < 86400) return '${(seconds / 3600).round()} س';
    return '${(seconds / 86400).round()} يوم';
  }

  /// "+964 758 452 2312" for display; tel/wa use digits only.
  static String phone(String p) {
    final m = RegExp(r'^\+964(\d{3})(\d{3})(\d{4})$').firstMatch(p);
    return m == null ? p : '+964 ${m[1]} ${m[2]} ${m[3]}';
  }

  static String digits(String p) => p.replaceAll(RegExp(r'[^0-9]'), '');
}

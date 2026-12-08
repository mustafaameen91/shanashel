import 'package:flutter/material.dart';

import 'tokens.g.dart';

/// Derived colours and gradients, all built from [Tokens] (the dashboard palette).
/// Screens use these roles, never raw hex values.
class AppColors {
  AppColors._();

  static const onBrand = Colors.white;
  static const whatsapp = Tokens.gain;

  /// Dims the page underneath while another page slides over it.
  static final Color pageScrim = Tokens.ink.withValues(alpha: 0.08);

  /// Page header fill once content scrolls under it (canvas paper, near-opaque).
  static final Color headerScrolled = Tokens.paper.withValues(alpha: 0.97);

  /// Soft background tint of a semantic colour (chips, badges, selected rows).
  static Color tint(Color c, [double alpha = 0.12]) => c.withValues(alpha: alpha);

  /// Board freshness by the client's last real contact (web: ≤2d green, ≤5d amber, older red, none grey).
  static Color freshness(String f) => switch (f) {
    'fresh' => Tokens.gain,
    'cooling' => Tokens.amber,
    'cold' => Tokens.flag,
    _ => Tokens.slate,
  };

  /// Days-in-stage highlight (web: ≥3 amber, ≥7 red).
  static Color stageAge(int days) =>
      days >= 7 ? Tokens.flag : (days >= 3 ? Tokens.amber : Tokens.slate);

  /// Semantic tones used by status badges.
  static Color tone(String tone) => switch (tone) {
    'ok' => Tokens.gain,
    'warn' => Tokens.amber,
    'flag' => Tokens.flag,
    'info' => Tokens.petrol,
    _ => Tokens.slate,
  };

  /// Translucent white used on top of gradient tiles.
  static Color onBrandSoft([double alpha = 0.85]) =>
      Colors.white.withValues(alpha: alpha);
}

/// Gradients mirroring the web dashboard (globals.css `.stat`, primary button).
class AppGradients {
  AppGradients._();

  // Web mixes for tiles 2 and 3 (color-mix with blue / rose) — derived here, not hardcoded in screens.
  static const Color _blue = Color(0xFF2563EB);
  static const Color _rose = Color(0xFFF43F5E);

  /// Primary CTA / active state: teal → emerald, starting at the reading edge (RTL right).
  static const LinearGradient primary = LinearGradient(
    begin: AlignmentDirectional.centerStart,
    end: AlignmentDirectional.centerEnd,
    colors: [Tokens.petrol, Tokens.emerald],
  );

  /// Stat tiles cycle through these four by position (teal, deep teal, amber, ink).
  static final List<LinearGradient> stats = [
    _diag(Tokens.petrol, Tokens.emerald),
    _diag(Tokens.petrolDeep, Color.lerp(Tokens.petrol, _blue, 0.3)!),
    _diag(Tokens.amber, Color.lerp(Tokens.amber, _rose, 0.45)!),
    _diag(Tokens.ink, Tokens.petrolDeep),
  ];

  static LinearGradient stat(int i) => stats[i % stats.length];

  static LinearGradient _diag(Color a, Color b) => LinearGradient(
    begin: AlignmentDirectional.topStart,
    end: AlignmentDirectional.bottomEnd,
    colors: [a, b],
  );
}

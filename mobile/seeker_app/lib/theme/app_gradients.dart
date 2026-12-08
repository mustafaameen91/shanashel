import 'package:flutter/widgets.dart';

import 'tokens.g.dart';

/// The dashboard's teal→emerald brand gradient, for primary CTAs and active
/// states only (active nav pill, primary buttons, featured badge).
///
/// Ends short of pure emerald: white label text on #10B981 fails contrast
/// (token note), so the end stop is a 60% blend that keeps white text legible.
class AppGradients {
  AppGradients._();

  static final Color _end = Color.lerp(Tokens.petrol, Tokens.emerald, 0.6)!;

  static final LinearGradient primary = LinearGradient(
    begin: AlignmentDirectional.centerStart,
    end: AlignmentDirectional.centerEnd,
    colors: [Tokens.petrol, _end],
  );

  /// Soft mint wash for the app canvas (paper → a whisper of emerald).
  static final LinearGradient canvas = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color.lerp(Tokens.paper, Tokens.emerald, 0.06)!, Tokens.paper],
  );
}

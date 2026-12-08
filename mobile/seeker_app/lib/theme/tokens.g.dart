// GENERATED FILE — DO NOT EDIT BY HAND.
// Source of truth: design-tokens/tokens.json
// Regenerate: cd design-tokens && npm run build

import 'dart:ui';

/// Raw design tokens. Consumed by AppTheme; do not use colours/sizes directly in screens.
class Tokens {
  Tokens._();

  // ---- colour ----
  /// Primary text, headers. Near-black, green undertone
  static const Color ink = Color(0xFF0F1F1C);

  /// Primary brand (refreshed teal, 2026-12-08). Buttons, links, active states, gradient start
  static const Color petrol = Color(0xFF0F766E);

  /// Pressed states, dark surfaces
  static const Color petrolDeep = Color(0xFF115E59);

  /// VERIFICATION ONLY. Never CTAs/promos/headers (hard rule #7)
  static const Color brass = Color(0xFFB98A2E);

  /// App canvas behind cards. Pale mint-grey
  static const Color paper = Color(0xFFF3F7F6);

  /// Cards
  static const Color surface = Color(0xFFFFFFFF);

  /// Borders, dividers
  static const Color line = Color(0xFFE3EAE8);

  /// Secondary text
  static const Color slate = Color(0xFF5B6B68);

  /// Errors, listing flags, price-realism warnings
  static const Color flag = Color(0xFFDC2626);

  /// Positive deltas in dashboard metrics only
  static const Color gain = Color(0xFF16A34A);

  /// Gradient end for the active nav pill / primary highlights. Never body text (contrast)
  static const Color emerald = Color(0xFF10B981);

  /// Warnings / cooling states (SLA amber, freshness, pending). Not for CTAs. Distinct from brass (verification only)
  static const Color amber = Color(0xFFD97706);

  // ---- space ----
  static const double s0 = 0.0;
  static const double sXs = 4.0;
  static const double sSm = 8.0;
  static const double sMd = 12.0;
  static const double sLg = 16.0;
  static const double sXl = 20.0;
  static const double s2xl = 24.0;
  static const double s3xl = 32.0;
  static const double s4xl = 48.0;

  // ---- radius ----
  static const double radiusS = 6.0;
  static const double radiusM = 12.0;
  static const double radiusL = 20.0;
  static const double radiusFull = 9999.0;
  static const double radiusXl = 24.0;

  // ---- font families ----
  static const String fontDisplay = "Readex Pro";
  static const String fontBody = "IBM Plex Sans Arabic";
  static const String fontMono = "IBM Plex Mono";

  // ---- type scale (size, lineHeight, weight, family) ----
  static const double fsDisplayL = 32.0;
  static const double lhDisplayL = 1.2500; // line-height multiple
  static const int fwDisplayL = 700;
  static const String ffDisplayL = "Readex Pro";
  static const double fsDisplayS = 24.0;
  static const double lhDisplayS = 1.3333; // line-height multiple
  static const int fwDisplayS = 700;
  static const String ffDisplayS = "Readex Pro";
  static const double fsTitle = 20.0;
  static const double lhTitle = 1.4000; // line-height multiple
  static const int fwTitle = 600;
  static const String ffTitle = "Readex Pro";
  static const double fsBodyL = 17.0;
  static const double lhBodyL = 1.5294; // line-height multiple
  static const int fwBodyL = 400;
  static const String ffBodyL = "IBM Plex Sans Arabic";
  static const double fsBody = 15.0;
  static const double lhBody = 1.6000; // line-height multiple
  static const int fwBody = 400;
  static const String ffBody = "IBM Plex Sans Arabic";
  static const double fsCaption = 13.0;
  static const double lhCaption = 1.5385; // line-height multiple
  static const int fwCaption = 400;
  static const String ffCaption = "IBM Plex Sans Arabic";
  static const double fsMicro = 11.0;
  static const double lhMicro = 1.4545; // line-height multiple
  static const int fwMicro = 500;
  static const String ffMicro = "IBM Plex Sans Arabic";

  // ---- motion (ms) ----
  static const int motionSheet = 200;
  static const int motionSkeleton = 150;
  static const int motionSeal = 400;

  // ---- elevation ----
  static const Color shadowCardColor = Color(0x0A0F1F1C);
  static const Offset shadowCardOffset = Offset(0.0, 1.0);
  static const double shadowCardBlur = 2.0;
  static const Color shadowFloatColor = Color(0x1F11201E);
  static const Offset shadowFloatOffset = Offset(0.0, 8.0);
  static const double shadowFloatBlur = 24.0;
}

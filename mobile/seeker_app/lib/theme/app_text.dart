import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'tokens.g.dart';

/// Semantic text styles, built once from the generated [Tokens].
///
/// Screens use these roles (AppText.body, AppText.displayS, ...) and never
/// construct TextStyle with raw sizes. Families come from the token source:
/// Readex Pro (display), IBM Plex Sans Arabic (body), IBM Plex Mono (data).
///
/// NOTE (performance / BUILD-DOC section 9): google_fonts fetches at runtime.
/// Before launch we self-host + subset these three families. Tracked in MEMORY.md.
class AppText {
  AppText._();

  // Mobile scale (2026-12 refinement): one step calmer than the web token
  // names suggest. Phones read 20/17/15/13, so each role borrows the next
  // token down: displayL→24, displayS→20 (screen titles), title→17 (section
  // headers, app bars). Sizes still come only from the generated tokens.
  static final TextStyle displayL = GoogleFonts.readexPro(
    fontSize: Tokens.fsDisplayS,
    height: Tokens.lhDisplayS,
    fontWeight: FontWeight.w700,
    color: Tokens.ink,
  );
  static final TextStyle displayS = GoogleFonts.readexPro(
    fontSize: Tokens.fsTitle,
    height: Tokens.lhTitle,
    fontWeight: FontWeight.w700,
    color: Tokens.ink,
  );
  static final TextStyle title = GoogleFonts.readexPro(
    fontSize: Tokens.fsBodyL,
    height: Tokens.lhBodyL,
    fontWeight: FontWeight.w600,
    color: Tokens.ink,
  );
  static final TextStyle bodyL = GoogleFonts.ibmPlexSansArabic(
    fontSize: Tokens.fsBodyL,
    height: Tokens.lhBodyL,
    fontWeight: FontWeight.w400,
    color: Tokens.ink,
  );
  static final TextStyle body = GoogleFonts.ibmPlexSansArabic(
    fontSize: Tokens.fsBody,
    height: Tokens.lhBody,
    fontWeight: FontWeight.w400,
    color: Tokens.ink,
  );

  /// Card / row titles: body size, semibold, tighter leading.
  static final TextStyle label = body.copyWith(
    fontWeight: FontWeight.w600,
    height: Tokens.lhCaption,
  );
  static final TextStyle caption = GoogleFonts.ibmPlexSansArabic(
    fontSize: Tokens.fsCaption,
    height: Tokens.lhCaption,
    fontWeight: FontWeight.w400,
    color: Tokens.slate,
  );

  /// micro: badges and counters only (never running Arabic copy).
  static final TextStyle micro = GoogleFonts.ibmPlexSansArabic(
    fontSize: Tokens.fsMicro,
    height: Tokens.lhMicro,
    fontWeight: FontWeight.w500,
    color: Tokens.slate,
  );

  /// Prices: Readex Pro bold in deep petrol. [size] is a token size
  /// (Tokens.fsBody on cards, Tokens.fsDisplayS on the detail hero).
  static TextStyle price([double size = Tokens.fsBody]) =>
      GoogleFonts.readexPro(
        fontSize: size,
        height: 1.25,
        fontWeight: FontWeight.w700,
        color: Tokens.petrolDeep,
      );

  /// Tabular figures for prices and numeric data.
  static TextStyle mono({double? size, Color? color, FontWeight? weight}) =>
      GoogleFonts.ibmPlexMono(
        fontSize: size ?? Tokens.fsBody,
        color: color ?? Tokens.ink,
        fontWeight: weight ?? FontWeight.w600,
      );
}

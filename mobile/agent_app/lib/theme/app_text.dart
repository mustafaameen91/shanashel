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

  static final TextStyle displayL = GoogleFonts.readexPro(
    fontSize: Tokens.fsDisplayL,
    height: Tokens.lhDisplayL,
    fontWeight: FontWeight.w700,
    color: Tokens.ink,
  );
  static final TextStyle displayS = GoogleFonts.readexPro(
    fontSize: Tokens.fsDisplayS,
    height: Tokens.lhDisplayS,
    fontWeight: FontWeight.w700,
    color: Tokens.ink,
  );
  static final TextStyle title = GoogleFonts.readexPro(
    fontSize: Tokens.fsTitle,
    height: Tokens.lhTitle,
    fontWeight: FontWeight.w600,
    color: Tokens.ink,
  );
  /// Page header title (SubPageHeader): 17 semibold, display family.
  static final TextStyle headerTitle = GoogleFonts.readexPro(
    fontSize: Tokens.fsBodyL,
    height: Tokens.lhTitle,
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
  static final TextStyle caption = GoogleFonts.ibmPlexSansArabic(
    fontSize: Tokens.fsCaption,
    height: Tokens.lhCaption,
    fontWeight: FontWeight.w400,
    color: Tokens.slate,
  );

  /// micro: uppercase Latin ONLY, never Arabic (token comment).
  static final TextStyle micro = GoogleFonts.ibmPlexSansArabic(
    fontSize: Tokens.fsMicro,
    height: Tokens.lhMicro,
    fontWeight: FontWeight.w500,
    color: Tokens.slate,
  );

  /// Tabular figures for prices and numeric data.
  static TextStyle mono({double? size, Color? color, FontWeight? weight}) =>
      GoogleFonts.ibmPlexMono(
        fontSize: size ?? Tokens.fsBody,
        color: color ?? Tokens.ink,
        fontWeight: weight ?? FontWeight.w600,
      );
}

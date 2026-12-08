import 'tokens.g.dart';

/// Component sizes. Kept refined (not oversized); built on the token scale where one exists.
class AppSizes {
  AppSizes._();

  // Icons
  static const double iconXs = 14;
  static const double iconSm = 16;
  static const double iconMd = 20;
  static const double iconLg = 24;
  static const double iconEmpty = 44;

  /// Minimum touch target (Apple HIG 44pt).
  static const double touch = 44;
  static const double buttonHeight = 48;
  static const double chipHeight = 34;
  static const double avatar = 36;
  static const double dot = 8;
  static const double swatch = 36;
  static const double infoLabel = 110;

  /// Cards use the dashboard's large radius.
  static const double cardRadius = Tokens.radiusXl;
  static const double controlRadius = Tokens.radiusM;

  // Board
  static const double boardColumnWidth = 292;
  static const double boardEdgeScroll = 56;

  // Stat tiles
  static const double statIconBox = 34;
  static const double statValue = 26;

  // Page header (SubPageHeader): one height for every page, title-only or title + subtitle.
  static const double headerHeight = 60;
  static const double headerChip = 40;

  static const double slaBar = 4;
  static const double freshBar = 4;
  static const double sheetMaxHeightFactor = 0.9;
}

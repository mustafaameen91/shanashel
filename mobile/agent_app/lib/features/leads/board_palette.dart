import 'dart:ui';

import '../../theme/tokens.g.dart';
import 'lead.dart';

String _hex(Color c) => '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0').toUpperCase()}';

/// Stage colours the server stores (web palette keys slate/petrol/deep/gain/flag/ink), as #RRGGBB.
final List<String> stagePalette = [
  for (final c in [Tokens.slate, Tokens.petrol, Tokens.petrolDeep, Tokens.gain, Tokens.flag, Tokens.ink]) _hex(c),
];

Color hexColor(String hex) => parseHexColor(hex);

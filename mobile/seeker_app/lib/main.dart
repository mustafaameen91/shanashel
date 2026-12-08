import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';

void main() {
  runApp(
    // ProviderScope hosts all Riverpod controllers.
    const ProviderScope(child: SeekerApp()),
  );
}

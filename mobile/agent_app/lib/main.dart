import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'router.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  final loggedIn = prefs.getString('agent_token') != null;
  runApp(
    ProviderScope(
      overrides: [initialLoggedInProvider.overrideWithValue(loggedIn)],
      child: const AgentApp(),
    ),
  );
}

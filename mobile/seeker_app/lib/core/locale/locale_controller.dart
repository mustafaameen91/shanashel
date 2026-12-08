import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// App locale (persisted). Arabic by default; switchable to English.
/// Changing it rebuilds the whole app and flips direction (RTL/LTR).
class LocaleController extends Notifier<Locale> {
  static const _key = 'locale';
  SharedPreferences? _prefs;

  @override
  Locale build() {
    _load();
    return const Locale('ar');
  }

  Future<void> _load() async {
    _prefs = await SharedPreferences.getInstance();
    final code = _prefs!.getString(_key);
    if (code != null && code != state.languageCode) {
      state = Locale(code);
    }
  }

  Future<void> setLocale(Locale locale) async {
    state = locale;
    _prefs ??= await SharedPreferences.getInstance();
    await _prefs!.setString(_key, locale.languageCode);
  }
}

final localeProvider = NotifierProvider<LocaleController, Locale>(
  LocaleController.new,
);

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'area_unit.dart';

/// The chosen area unit (persisted). Metric by default; switchable to imperial.
/// Every widget that shows an area watches this, so changing it instantly
/// reformats all areas app-wide.
class UnitController extends Notifier<AreaUnit> {
  static const _key = 'area_unit';
  SharedPreferences? _prefs;

  @override
  AreaUnit build() {
    _load();
    return AreaUnit.metric;
  }

  Future<void> _load() async {
    _prefs = await SharedPreferences.getInstance();
    final stored = _prefs!.getString(_key);
    if (stored == AreaUnit.imperial.name) {
      state = AreaUnit.imperial;
    } else if (stored == AreaUnit.metric.name) {
      state = AreaUnit.metric;
    }
  }

  Future<void> setUnit(AreaUnit unit) async {
    state = unit;
    _prefs ??= await SharedPreferences.getInstance();
    await _prefs!.setString(_key, unit.name);
  }
}

final unitProvider = NotifierProvider<UnitController, AreaUnit>(
  UnitController.new,
);

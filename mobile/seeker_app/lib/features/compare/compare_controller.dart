import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../shared/models/listing.dart';

/// The compare tray: up to [maxCompare] listings the seeker is weighing against
/// each other. Transient by design — a comparison is a momentary task, so it
/// lives in memory and resets when the app restarts (no server/local persist).
class CompareController extends Notifier<List<Listing>> {
  static const int maxCompare = 4;

  @override
  List<Listing> build() => const [];

  bool contains(String id) => state.any((l) => l.id == id);

  bool get isFull => state.length >= maxCompare;

  /// Adds the listing, or removes it if already present. Returns false when the
  /// tray is full and the listing isn't in it (so the UI can warn).
  bool toggle(Listing listing) {
    if (contains(listing.id)) {
      state = state.where((l) => l.id != listing.id).toList();
      return true;
    }
    if (isFull) return false;
    state = [...state, listing];
    return true;
  }

  void remove(String id) =>
      state = state.where((l) => l.id != id).toList();

  void clear() => state = const [];
}

final compareProvider =
    NotifierProvider<CompareController, List<Listing>>(CompareController.new);

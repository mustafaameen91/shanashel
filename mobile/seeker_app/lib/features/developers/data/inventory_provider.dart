import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../domain/inventory.dart';

/// Fetches a project's full inventory (payment plans + buildings → units).
final projectInventoryProvider =
    FutureProvider.family<ProjectInventory, String>((ref, id) async {
      final data = await ref.read(apiClientProvider).getData('/projects/$id');
      return ProjectInventory.fromJson(data as Map<String, dynamic>);
    });

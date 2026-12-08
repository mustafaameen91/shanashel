import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import 'job.dart';

/// Listings belonging to the agent's agency that still need verification.
class JobsController extends AsyncNotifier<List<Job>> {
  @override
  Future<List<Job>> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/listings?needsVerification=1', token: token);
    return (data as List<dynamic>)
        .map((e) => Job.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() => build());
  }
}

final jobsProvider = AsyncNotifierProvider<JobsController, List<Job>>(
  JobsController.new,
);

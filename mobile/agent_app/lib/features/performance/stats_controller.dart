import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';

class AgencyStats {
  const AgencyStats({
    required this.leadsToday,
    required this.newLeads,
    required this.avgResponseSeconds,
    required this.activeListings,
    required this.verifiedListings,
    required this.needsVerification,
    required this.staleListings,
    this.overdueSlaLeads = 0,
    this.overdueFollowups = 0,
  });

  final int leadsToday;
  final int newLeads;
  final int? avgResponseSeconds;
  final int activeListings;
  final int verifiedListings;
  final int needsVerification;
  final int staleListings;
  final int overdueSlaLeads;
  final int overdueFollowups;

  factory AgencyStats.fromJson(Map<String, dynamic> j) => AgencyStats(
    leadsToday: j['leadsToday'] as int,
    newLeads: j['newLeads'] as int,
    avgResponseSeconds: j['avgResponseSeconds'] as int?,
    activeListings: j['activeListings'] as int,
    verifiedListings: j['verifiedListings'] as int,
    needsVerification: j['needsVerification'] as int,
    staleListings: j['staleListings'] as int? ?? 0,
    overdueSlaLeads: j['overdueSlaLeads'] as int? ?? 0,
    overdueFollowups: j['overdueFollowups'] as int? ?? 0,
  );
}

class StatsController extends AsyncNotifier<AgencyStats> {
  @override
  Future<AgencyStats> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) {
      return const AgencyStats(
        leadsToday: 0,
        newLeads: 0,
        avgResponseSeconds: null,
        activeListings: 0,
        verifiedListings: 0,
        needsVerification: 0,
        staleListings: 0,
      );
    }
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/stats', token: token);
    return AgencyStats.fromJson(data as Map<String, dynamic>);
  }

  Future<void> refresh() async => state = await AsyncValue.guard(build);
}

final statsProvider = AsyncNotifierProvider<StatsController, AgencyStats>(
  StatsController.new,
);

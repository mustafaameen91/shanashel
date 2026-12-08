import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/models/listing.dart';
import '../domain/developer.dart';
import '../domain/project.dart';

/// A developer profile plus its projects and available properties.
class DeveloperDetail {
  const DeveloperDetail({
    required this.developer,
    required this.projects,
    required this.listings,
  });
  final Developer developer;
  final List<Project> projects;
  final List<Listing> listings;
}

class DevelopersRepository {
  const DevelopersRepository(this._api);
  final ApiClient _api;

  Future<List<Developer>> list({String? query}) async {
    final q = query?.trim();
    final data =
        await _api.getData(
              '/developers',
              query: (q != null && q.isNotEmpty) ? {'q': q} : null,
            )
            as List<dynamic>;
    return data
        .map((e) => Developer.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<DeveloperDetail> byId(String id) async {
    final data = await _api.getData('/developers/$id') as Map<String, dynamic>;
    // `projects` on the developer itself is the count; the arrays come under
    // `projectList` / `properties`.
    final projects = (data['projectList'] as List<dynamic>)
        .map((e) => Project.fromJson(e as Map<String, dynamic>))
        .toList();
    final listings = (data['properties'] as List<dynamic>)
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
    return DeveloperDetail(
      developer: Developer.fromJson(data),
      projects: projects,
      listings: listings,
    );
  }
}

final developersRepositoryProvider = Provider<DevelopersRepository>(
  (ref) => DevelopersRepository(ref.watch(apiClientProvider)),
);

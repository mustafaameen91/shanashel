import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../board/board_controller.dart';
import '../leads/lead.dart';
import '../viewings/viewing.dart';

class ClientRow {
  const ClientRow({required this.id, required this.name, required this.phone, required this.tags, required this.leadsCount});
  final String id, name, phone;
  final List<ClientTag> tags;
  final int leadsCount;

  factory ClientRow.fromJson(Map<String, dynamic> j) => ClientRow(
    id: j['id'] as String,
    name: j['name'] as String? ?? 'عميل',
    phone: j['phone'] as String? ?? '',
    tags: _tags(j['tags']),
    leadsCount: j['leadsCount'] as int? ?? 0,
  );
}

List<ClientTag> _tags(dynamic v) => (v as List? ?? const [])
    .map((t) => t as Map<String, dynamic>)
    .map((t) => ClientTag(t['name'] as String, t['color'] as String? ?? 'slate'))
    .toList();

class ClientPage {
  const ClientPage({required this.items, required this.total, required this.page, required this.pageSize});
  final List<ClientRow> items;
  final int total, page, pageSize;
}

Future<ClientPage> fetchClients(Ref ref, String q, int page) async {
  final token = ref.read(authProvider.notifier).token;
  if (token == null) return const ClientPage(items: [], total: 0, page: 1, pageSize: 25);
  final j = await ref.read(apiProvider).get(
    '/api/v1/agency/clients?q=${Uri.encodeQueryComponent(q)}&page=$page',
    token: token,
  ) as Map<String, dynamic>;
  return ClientPage(
    items: (j['items'] as List).map((e) => ClientRow.fromJson(e as Map<String, dynamic>)).toList(),
    total: j['total'] as int? ?? 0,
    page: j['page'] as int? ?? page,
    pageSize: j['pageSize'] as int? ?? 25,
  );
}

/// One page of the client search (agents: clients they have a lead with).
final clientsPageProvider = FutureProvider.autoDispose.family<ClientPage, (String, int)>((ref, arg) {
  ref.watch(authProvider);
  return fetchClients(ref, arg.$1, arg.$2);
});

class ClientDetail {
  const ClientDetail({
    required this.id,
    required this.name,
    required this.phone,
    required this.tags,
    required this.leads,
    required this.viewings,
    required this.activities,
    required this.createdAtMillis,
    this.altPhone,
    this.email,
    this.address,
    this.notes,
  });
  final String id, name, phone;
  final String? altPhone, email, address, notes;
  final List<ClientTag> tags;
  final List<Lead> leads;
  final List<Viewing> viewings;
  final List<Activity> activities;
  final int createdAtMillis;
}

final clientDetailProvider = FutureProvider.autoDispose.family<ClientDetail, String>((ref, id) async {
  ref.watch(authProvider);
  final token = ref.read(authProvider.notifier).token;
  if (token == null) throw ApiException('unauthorized');
  final j = await ref.read(apiProvider).get('/api/v1/agency/clients/$id', token: token) as Map<String, dynamic>;
  return ClientDetail(
    id: j['id'] as String,
    name: j['name'] as String? ?? 'عميل',
    phone: j['phone'] as String? ?? '',
    altPhone: j['altPhone'] as String?,
    email: j['email'] as String?,
    address: j['address'] as String?,
    notes: j['notes'] as String?,
    tags: _tags(j['tags']),
    createdAtMillis: j['createdAtMillis'] as int? ?? 0,
    leads: (j['leads'] as List).map((e) => Lead.fromJson(e as Map<String, dynamic>)).toList(),
    viewings: (j['viewings'] as List).map((e) => Viewing.fromJson(e as Map<String, dynamic>)).toList(),
    activities: (j['activities'] as List).map((e) => Activity.fromJson(e as Map<String, dynamic>)).toList(),
  );
});

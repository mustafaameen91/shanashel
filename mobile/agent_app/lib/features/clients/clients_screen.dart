import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../board/board_controller.dart';
import '../whatsapp/whatsapp.dart';
import 'client_screen.dart';
import 'clients_controller.dart';

/// Client search (name / phone / email), 25 per page with "load more".
class ClientsScreen extends ConsumerStatefulWidget {
  const ClientsScreen({super.key});
  static const path = '/clients';
  @override
  ConsumerState<ClientsScreen> createState() => _ClientsScreenState();
}

class _ClientsScreenState extends ConsumerState<ClientsScreen> {
  String _q = '';
  int _pages = 1;
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final first = ref.watch(clientsPageProvider((_q, 1)));
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: const SubPageHeader(title: 'العملاء'),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.sSm),
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'ابحث بالاسم أو الهاتف أو البريد',
                prefixIcon: Icon(AppIcons.search, size: AppSizes.iconMd),
                isDense: true,
              ),
              onChanged: (v) {
                _debounce?.cancel();
                _debounce = Timer(const Duration(milliseconds: 350), () => setState(() {
                  _q = v.trim();
                  _pages = 1;
                }));
              },
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                setState(() => _pages = 1);
                ref.invalidate(clientsPageProvider);
              },
              child: first.when(
                skipLoadingOnRefresh: true,
                loading: () => const LoadingView(),
                error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(clientsPageProvider)),
                data: (p) {
                  if (p.items.isEmpty) {
                    return EmptyView(
                      icon: AppIcons.clients,
                      title: _q.isEmpty ? 'لا عملاء بعد' : 'لا نتائج لـ «$_q»',
                      subtitle: _q.isEmpty ? 'يظهر هنا العملاء الذين لديك طلبات معهم.' : 'جرّب جزءاً من الاسم أو آخر أرقام الهاتف.',
                    );
                  }
                  final rows = <ClientRow>[...p.items];
                  var more = p.total > p.items.length;
                  var loading = false;
                  for (var i = 2; i <= _pages; i++) {
                    final next = ref.watch(clientsPageProvider((_q, i)));
                    if (next.isLoading) loading = true;
                    rows.addAll(next.asData?.value.items ?? const []);
                    more = (next.asData?.value.total ?? p.total) > rows.length;
                  }
                  return ListView.separated(
                    padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.s3xl),
                    itemCount: rows.length + 2,
                    separatorBuilder: (_, _) => const SizedBox(height: Tokens.sSm),
                    itemBuilder: (_, i) {
                      if (i == 0) {
                        return Text('${p.total} عميل', style: AppText.caption);
                      }
                      if (i == rows.length + 1) {
                        if (loading) return const LoadingView();
                        return more
                            ? OutlinedButton(onPressed: () => setState(() => _pages++), child: const Text('عرض المزيد'))
                            : const SizedBox.shrink();
                      }
                      return _ClientCard(row: rows[i - 1]);
                    },
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ClientCard extends StatelessWidget {
  const _ClientCard({required this.row});
  final ClientRow row;

  @override
  Widget build(BuildContext context) => AppCard(
    padding: const EdgeInsets.all(Tokens.sMd),
    onTap: () => context.push(ClientScreen.pathFor(row.id)),
    child: Row(
      children: [
        InitialAvatar(row.name),
        const SizedBox(width: Tokens.sMd),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(row.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
              if (row.phone.isNotEmpty) Ltr(Fmt.phone(row.phone), style: AppText.caption),
              if (row.tags.isNotEmpty || row.leadsCount > 0) ...[
                const SizedBox(height: Tokens.sXs),
                Wrap(
                  spacing: Tokens.sXs,
                  runSpacing: Tokens.sXs,
                  children: [
                    ToneBadge('${row.leadsCount} طلب', Tokens.slate),
                    for (final t in row.tags.take(3)) ToneBadge(t.name, tagColor(t.colorKey)),
                  ],
                ),
              ],
            ],
          ),
        ),
        if (row.phone.isNotEmpty) ContactButtons(name: row.name, phone: row.phone, compact: true),
      ],
    ),
  );
}

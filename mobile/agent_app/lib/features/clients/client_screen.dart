import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/segment_tabs.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../board/board_controller.dart';
import '../leads/lead_actions.dart';
import '../leads/lead_detail_screen.dart';
import '../leads/leads_screen.dart';
import '../viewings/viewings_screen.dart';
import '../whatsapp/whatsapp.dart';
import 'clients_controller.dart';

/// Client profile: contact, tags, their leads, viewings and timeline.
class ClientScreen extends ConsumerStatefulWidget {
  const ClientScreen({super.key, required this.id});
  final String id;
  static const pathPattern = '/clients/:id';
  static String pathFor(String id) => '/clients/$id';

  @override
  ConsumerState<ClientScreen> createState() => _ClientScreenState();
}

class _ClientScreenState extends ConsumerState<ClientScreen> {
  String _tab = 'leads';

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(clientDetailProvider(widget.id));
    final manager = ref.watch(authProvider).asData?.value?.isManager == true;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: async.asData?.value.name ?? 'العميل',
        // LRI…PDI keeps the phone LTR inside the RTL line.
        subtitle: (async.asData?.value.phone ?? '').isEmpty ? null : '\u2066${Fmt.phone(async.asData!.value.phone)}\u2069',
      ),
      floatingActionButton: async.hasValue
          ? FloatingActionButton.extended(
              onPressed: () => showAddActivitySheet(context, ref, clientId: widget.id),
              icon: const Icon(AppIcons.add),
              label: const Text('نشاط'),
            )
          : null,
      body: async.when(
        skipLoadingOnRefresh: true,
        skipLoadingOnReload: true,
        loading: () => const LoadingView(),
        error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(clientDetailProvider(widget.id))),
        data: (c) => RefreshIndicator(
          onRefresh: () => ref.refresh(clientDetailProvider(widget.id).future),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s4xl * 2),
            children: [
              AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        InitialAvatar(c.name, size: AppSizes.avatar + 8),
                        const SizedBox(width: Tokens.sMd),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(c.name, style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700)),
                              Text('عميل منذ ${Fmt.date(c.createdAtMillis)}', style: AppText.caption),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (c.tags.isNotEmpty) ...[
                      const SizedBox(height: Tokens.sSm),
                      Wrap(
                        spacing: Tokens.sXs,
                        runSpacing: Tokens.sXs,
                        children: [for (final t in c.tags) ToneBadge(t.name, tagColor(t.colorKey), icon: AppIcons.tag)],
                      ),
                    ],
                    const SizedBox(height: Tokens.sSm),
                    if (c.phone.isNotEmpty) InfoRow('الهاتف', Fmt.phone(c.phone), ltr: true),
                    if (c.altPhone != null && c.altPhone!.isNotEmpty) InfoRow('هاتف آخر', Fmt.phone(c.altPhone!), ltr: true),
                    if (c.email != null && c.email!.isNotEmpty) InfoRow('البريد', c.email!, ltr: true),
                    if (c.address != null && c.address!.isNotEmpty) InfoRow('العنوان', c.address!),
                    if (c.notes != null && c.notes!.isNotEmpty) InfoRow('ملاحظات', c.notes!),
                    if (c.phone.isNotEmpty) ...[
                      const SizedBox(height: Tokens.sMd),
                      ContactButtons(name: c.name, phone: c.phone),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: Tokens.sMd),
              SegmentTabs(
                items: [
                  (key: 'leads', label: 'الطلبات', count: c.leads.length),
                  (key: 'viewings', label: 'المعاينات', count: c.viewings.length),
                  (key: 'timeline', label: 'السجل', count: c.activities.length),
                ],
                value: _tab,
                onChanged: (t) => setState(() => _tab = t),
              ),
              const SizedBox(height: Tokens.sSm),
              ...switch (_tab) {
                'viewings' => c.viewings.isEmpty
                    ? [const EmptyView(icon: AppIcons.viewing, title: 'لا معاينات لهذا العميل', scrollable: false)]
                    : [
                        for (final v in c.viewings)
                          Padding(
                            padding: const EdgeInsets.only(bottom: Tokens.sMd),
                            child: ViewingCard(v: v, showAgent: manager, showClient: false),
                          ),
                      ],
                'timeline' => c.activities.isEmpty
                    ? [const EmptyView(icon: AppIcons.note, title: 'لا نشاط بعد', scrollable: false)]
                    : [
                        AppCard(
                          padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg, vertical: Tokens.sSm),
                          child: Column(
                            children: [
                              for (var i = 0; i < c.activities.length; i++) ...[
                                if (i > 0) const Divider(),
                                TimelineRow(activity: c.activities[i]),
                              ],
                            ],
                          ),
                        ),
                      ],
                _ => c.leads.isEmpty
                    ? [const EmptyView(icon: AppIcons.leads, title: 'لا طلبات ظاهرة لك لهذا العميل', scrollable: false)]
                    : [
                        for (final l in c.leads)
                          Padding(
                            padding: const EdgeInsets.only(bottom: Tokens.sMd),
                            child: LeadTile(lead: l, showAgent: manager),
                          ),
                      ],
              },
            ],
          ),
        ),
      ),
    );
  }
}

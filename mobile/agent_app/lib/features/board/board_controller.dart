import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../../theme/tokens.g.dart';
import '../leads/lead.dart';
import '../leads/leads_controller.dart';

class ClientTag {
  const ClientTag(this.name, this.colorKey);
  final String name;
  final String colorKey;
}

/// A deal card on the board (web board fields).
class BoardCard {
  const BoardCard({
    required this.id,
    required this.stageId,
    required this.client,
    required this.tags,
    required this.stars,
    required this.daysInStage,
    required this.freshness,
    required this.followUpLate,
    required this.valueIsMonthly,
    this.listingTitle,
    this.projectId,
    this.projectName,
    this.valueIqd,
    this.expectedClose,
    this.agentName,
    this.lastActivityAtMillis,
    this.nextActionAtMillis,
    this.slaDueAtMillis,
    this.lostReason,
    this.pendingTransfer,
  });

  final String id;
  final String stageId;
  final ClientRef client;
  final List<ClientTag> tags;
  final int stars;
  final int daysInStage;
  final String freshness; // fresh | cooling | cold | none
  final bool followUpLate;
  final bool valueIsMonthly;
  final String? listingTitle;
  final String? projectId;
  final String? projectName;
  final num? valueIqd;
  final String? expectedClose;
  final String? agentName;
  final int? lastActivityAtMillis;
  final int? nextActionAtMillis;
  final int? slaDueAtMillis;
  final String? lostReason;
  final PendingTransfer? pendingTransfer;

  String? get subject => projectName ?? listingTitle;

  BoardCard copyWith({String? stageId, int? stars}) => BoardCard(
    id: id,
    stageId: stageId ?? this.stageId,
    client: client,
    tags: tags,
    stars: stars ?? this.stars,
    daysInStage: stageId != null && stageId != this.stageId ? 0 : daysInStage,
    freshness: freshness,
    followUpLate: followUpLate,
    valueIsMonthly: valueIsMonthly,
    listingTitle: listingTitle,
    projectId: projectId,
    projectName: projectName,
    valueIqd: valueIqd,
    expectedClose: expectedClose,
    agentName: agentName,
    lastActivityAtMillis: lastActivityAtMillis,
    nextActionAtMillis: nextActionAtMillis,
    slaDueAtMillis: slaDueAtMillis,
    lostReason: lostReason,
    pendingTransfer: pendingTransfer,
  );

  factory BoardCard.fromJson(Map<String, dynamic> j) {
    final c = j['client'] as Map<String, dynamic>;
    return BoardCard(
      id: j['id'] as String,
      stageId: j['stageId'] as String,
      client: ClientRef.fromJson(c),
      tags: (c['tags'] as List? ?? const [])
          .map((t) => t as Map<String, dynamic>)
          .map((t) => ClientTag(t['name'] as String, t['color'] as String? ?? 'slate'))
          .toList(),
      stars: j['stars'] as int? ?? 0,
      daysInStage: ((j['daysInStage'] as int?) ?? 0).clamp(0, 1 << 20),
      freshness: j['freshness'] as String? ?? 'none',
      followUpLate: j['followUpLate'] as bool? ?? false,
      valueIsMonthly: j['valueIsMonthly'] as bool? ?? false,
      listingTitle: (j['listing'] as Map<String, dynamic>?)?['titleAr'] as String?,
      projectId: (j['project'] as Map<String, dynamic>?)?['id'] as String?,
      projectName: (j['project'] as Map<String, dynamic>?)?['nameAr'] as String?,
      valueIqd: j['valueIqd'] as num?,
      expectedClose: j['expectedClose'] as String?,
      agentName: (j['agent'] as Map<String, dynamic>?)?['name'] as String?,
      lastActivityAtMillis: j['lastActivityAtMillis'] as int?,
      nextActionAtMillis: j['nextActionAtMillis'] as int?,
      slaDueAtMillis: j['slaDueAtMillis'] as int?,
      lostReason: j['lostReason'] as String?,
      pendingTransfer: PendingTransfer.fromJson(j['pendingTransfer'] as Map<String, dynamic>?),
    );
  }
}

class BoardColumn {
  const BoardColumn({required this.stage, required this.cards});
  final LeadStageRef stage;
  final List<BoardCard> cards;

  num get total => cards.fold<num>(0, (s, c) => s + (c.valueIqd ?? 0));
}

class BoardData {
  const BoardData({required this.track, required this.columns, required this.closedDays});
  final String track;
  final List<BoardColumn> columns;
  final int closedDays;

  BoardColumn? columnOf(String stageId) {
    for (final c in columns) {
      if (c.stage.id == stageId) return c;
    }
    return null;
  }

  /// Local, optimistic move/update of one card.
  BoardData withCard(String cardId, BoardCard Function(BoardCard) f) {
    BoardCard? card;
    for (final col in columns) {
      for (final c in col.cards) {
        if (c.id == cardId) card = c;
      }
    }
    if (card == null) return this;
    final next = f(card);
    return BoardData(
      track: track,
      closedDays: closedDays,
      columns: [
        for (final col in columns)
          BoardColumn(
            stage: col.stage,
            cards: [
              if (col.stage.id == next.stageId && card.stageId != next.stageId) next,
              for (final c in col.cards)
                if (c.id != cardId) c else if (col.stage.id == next.stageId) next,
            ],
          ),
      ],
    );
  }
}

/// The board for one track (SALE | RENT).
class BoardController extends FamilyAsyncNotifier<BoardData, String> {
  @override
  Future<BoardData> build(String track) async {
    ref.watch(authProvider);
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return BoardData(track: track, columns: const [], closedDays: 30);
    final j = await ref.read(apiProvider).get('/api/v1/agency/pipeline/board?track=$track', token: token) as Map<String, dynamic>;
    return BoardData(
      track: j['track'] as String? ?? track,
      closedDays: j['closedDays'] as int? ?? 30,
      columns: (j['stages'] as List).map((e) {
        final s = e as Map<String, dynamic>;
        return BoardColumn(
          stage: LeadStageRef.fromJson(s),
          cards: (s['leads'] as List).map((c) => BoardCard.fromJson(c as Map<String, dynamic>)).toList(),
        );
      }).toList(),
    );
  }

  /// Optimistic local update (drag / stars); the caller then hits the API and refreshes.
  void local(String cardId, BoardCard Function(BoardCard) f) {
    final cur = state.asData?.value;
    if (cur != null) state = AsyncData(cur.withCard(cardId, f));
  }
}

final boardProvider = AsyncNotifierProvider.family<BoardController, BoardData, String>(BoardController.new);

/// Tag colours are web palette keys.
Color tagColor(String key) => switch (key) {
  'petrol' => Tokens.petrol,
  'deep' => Tokens.petrolDeep,
  'gain' => Tokens.gain,
  'flag' => Tokens.flag,
  'ink' => Tokens.ink,
  'amber' => Tokens.amber,
  _ => Tokens.slate,
};

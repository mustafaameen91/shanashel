import 'package:agent_app/features/board/board_controller.dart';
import 'package:agent_app/features/leads/lead.dart';
import 'package:flutter_test/flutter_test.dart';

BoardCard card(String id, String stage) => BoardCard.fromJson({
  'id': id,
  'stageId': stage,
  'client': {'id': 'c$id', 'name': 'n', 'phone': '+9647700000000'},
  'daysInStage': -1,
});

LeadStageRef st(String id) => LeadStageRef(id: id, name: id, color: parseHexColor(null), isWon: false, isLost: false);

void main() {
  test('optimistic move puts the card at the top of the target column only', () {
    final b = BoardData(track: 'SALE', closedDays: 30, columns: [
      BoardColumn(stage: st('a'), cards: [card('1', 'a'), card('2', 'a')]),
      BoardColumn(stage: st('b'), cards: [card('3', 'b')]),
    ]);
    expect(b.columns.first.cards.first.daysInStage, 0); // negative server days clamp to 0
    final m = b.withCard('2', (c) => c.copyWith(stageId: 'b'));
    expect(m.columns[0].cards.map((c) => c.id), ['1']);
    expect(m.columns[1].cards.map((c) => c.id), ['2', '3']);
    final s = m.withCard('3', (c) => c.copyWith(stars: 2));
    expect(s.columns[1].cards.map((c) => '${c.id}:${c.stars}'), ['2:0', '3:2']);
  });
}

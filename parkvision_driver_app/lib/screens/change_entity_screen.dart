import 'package:flutter/material.dart';

import '../data/api_client.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import '../widgets/entity_picker.dart';

/// Lets a driver move to another entity (e.g. from LIU to a company).
class ChangeEntityScreen extends StatefulWidget {
  const ChangeEntityScreen({super.key});

  @override
  State<ChangeEntityScreen> createState() => _ChangeEntityScreenState();
}

class _ChangeEntityScreenState extends State<ChangeEntityScreen> {
  int? _entityId;
  bool _busy = false;
  String? _error;

  Future<void> _save(AppState state, bool changing, int selected) async {
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    if (changing) {
      setState(() {
        _busy = true;
        _error = null;
      });
      try {
        await state.changeEntity(selected);
        messenger.showSnackBar(SnackBar(
            content: Text('Entity changed to ${state.userEntity.name}.')));
      } on ApiException catch (e) {
        if (mounted) setState(() => _error = e.message);
        return;
      } on NetworkException catch (e) {
        if (mounted) setState(() => _error = e.message);
        return;
      } finally {
        if (mounted) setState(() => _busy = false);
      }
    }
    navigator.pop();
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final current = state.user!.entityId;
    final selected = _entityId ?? current;
    final changing = selected != current;

    return Scaffold(
      appBar: AppBar(title: const Text('Entity')),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(24, 4, 24, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text('Who do you park for?', style: AppText.title),
                    const SizedBox(height: 6),
                    const Text(
                        'You can park at any location of your entity. '
                        'Pick the location from Home or Spaces.',
                        style: AppText.bodyMuted),
                    const SizedBox(height: 24),
                    EntityPicker(
                      selectedId: selected,
                      onChanged: (id) => setState(() => _entityId = id),
                    ),
                    if (changing) ...[
                      const SizedBox(height: 6),
                      const MessageBanner(
                        tone: MessageTone.warning,
                        text: 'Changing your entity needs approval again. Your plates '
                            'go back to Pending until the admin approves them.',
                      ),
                    ],
                    if (_error != null) ...[
                      const SizedBox(height: 6),
                      MessageBanner(tone: MessageTone.error, text: _error!),
                    ],
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
              child: FilledButton(
                onPressed: _busy ? null : () => _save(state, changing, selected),
                child: Text(changing ? 'Save entity' : 'Done'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

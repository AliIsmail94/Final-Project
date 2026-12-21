import 'package:flutter/material.dart';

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
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 8, 24, 16),
              child: FilledButton(
                onPressed: () {
                  if (changing) {
                    state.changeEntity(selected);
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                        content: Text('Entity changed to ${state.userEntity.name}.')));
                  }
                  Navigator.pop(context);
                },
                child: Text(changing ? 'Save entity' : 'Done'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

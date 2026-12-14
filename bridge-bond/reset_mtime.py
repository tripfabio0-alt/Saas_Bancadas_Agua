import json
import os

state_file = 'sync/sync_state.json'
if os.path.exists(state_file):
    with open(state_file, 'r', encoding='utf-8') as f:
        state = json.load(f)
    
    reset_count = 0
    for key in list(state.keys()):
        if key.endswith('_mtime'):
            state[key] = 0
            reset_count += 1
            
    with open(state_file, 'w', encoding='utf-8') as f:
        json.dump(state, f, indent=2)
    print(f'Resetados {reset_count} chaves de mtime no estado.')
else:
    print('Arquivo de estado no encontrado.')

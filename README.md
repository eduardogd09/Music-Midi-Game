# Music-Midi-Game

Plataforma web de treinamento musical com suporte a MIDI. Reconhece notas, acordes, inversoes, escalas, tonalidades e funcoes harmonicas em tempo real. Inclui exercicios de formacao e troca de acordes, treino de escalas, analise de desempenho e reproducao de som no navegador.

O projeto esta sendo construido em etapas para manter a engine musical independente da interface, dos dispositivos MIDI e do audio.

## Estado atual

- Engine musical: notas, intervalos, acordes, escalas, tonalidades e analise tonal inicial.
- Domain layer: construcao, validacao e opcoes pedagogicas para acordes.
- Workspace: contexto musical compartilhado com snapshots, eventos e historico.
- Playground: interface web para explorar notas, acordes, escalas, tonalidades, analise, MIDI e audio.
- MIDI: selecao de dispositivo, leitura de Note On/Off, estado de notas pressionadas e integracao com Workspace.
- Treinos: acordes, troca de acordes e escalas.
- Audio: sintetizador basico com Web Audio API, volume, waveform, velocity e polifonia.

## Comandos

```bash
pnpm install
pnpm test
pnpm build
pnpm dev
```

## Escopo ainda nao implementado

- MIDI sustain.
- Monitor MIDI completo.
- Harmony e Progression.
- Exercise Generator.
- Pontuacao avancada, ranking, conquistas e sincronizacao em nuvem.


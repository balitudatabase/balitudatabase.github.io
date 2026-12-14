import {SALAS_BALITU} from './balitu-trap-salas-balitu.js?v=1';
// Dificuldade crescente: mínimo de 3, 4, 5, 6, 7 e 8 surpresas por grupos de dez fases.
export const ROOMS=[
 {
  "name": "Parece seguro",
  "hiddenPits": [
   {
    "x": 340,
    "w": 85,
    "trigger": 276
   }
  ],
  "pop": [
   {
    "x": 570,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 475,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": [],
  "doorMove": {
   "trigger": 780,
   "x": 730
  }
 },
 {
  "name": "O segundo passo",
  "hiddenPits": [
   {
    "x": 250,
    "w": 76,
    "trigger": 190
   },
   {
    "x": 590,
    "w": 104,
    "trigger": 510
   }
  ],
  "pop": [
   {
    "x": 430,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 335,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": []
 },
 {
  "name": "Altura suspeita",
  "platforms": [
   {
    "x": 255,
    "y": 338,
    "w": 175,
    "h": 18
   }
  ],
  "pop": [
   {
    "x": 340,
    "y": 356,
    "w": 28,
    "h": 24,
    "trigger": 230,
    "when": "jump",
    "triggerMax": 480,
    "flip": true
   }
  ],
  "hiddenPits": [
   {
    "x": 575,
    "w": 95,
    "trigger": 500
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 710,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 615
   }
  ]
 },
 {
  "name": "A aterrissagem",
  "pits": [],
  "pop": [
   {
    "x": 447,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 270,
    "delay": 0.3
   }
  ],
  "hiddenPits": [
   {
    "x": 280,
    "w": 88,
    "trigger": 205
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 640,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 530,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Um passo atrás",
  "hiddenPits": [
   {
    "x": 360,
    "w": 100,
    "trigger": 310
   }
  ],
  "doorMove": {
   "trigger": 800,
   "x": 730
  },
  "pop": [
   {
    "x": 640,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 545,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": []
 },
 {
  "name": "Espinho atrasado",
  "pop": [
   {
    "x": 340,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 222,
    "delay": 0.35
   }
  ],
  "hiddenPits": [
   {
    "x": 170,
    "w": 68,
    "trigger": 98
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 760,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 650,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Não pare em cima",
  "pop": [
   {
    "x": 300,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 210,
    "delay": 0.44,
    "duration": 0.62
   },
   {
    "x": 540,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 450,
    "delay": 0.44
   }
  ],
  "hiddenPits": [],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 760,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 650,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Por baixo",
  "spikes": [],
  "platforms": [
   {
    "x": 310,
    "y": 320,
    "w": 135,
    "h": 18
   }
  ],
  "pits": [],
  "pop": [
   {
    "x": 320,
    "y": 338,
    "w": 115,
    "h": 24,
    "flip": true,
    "trigger": 230,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 570,
    "w": 100,
    "trigger": 495
   }
  ],
  "falling": [
   {
    "x": 490,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 380,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "A isca",
  "pop": [
   {
    "x": 370,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 250,
    "delay": 0.14,
    "duration": 1.05
   },
   {
    "x": 610,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 520,
    "delay": 0.08
   }
  ],
  "platforms": [
   {
    "x": 350,
    "y": 338,
    "w": 125,
    "h": 18
   }
  ],
  "spikes": [],
  "hiddenPits": [],
  "pits": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  }
 },
 {
  "name": "De uma vez",
  "spikes": [],
  "pop": [
   {
    "x": 265,
    "y": 414,
    "w": 34,
    "h": 26,
    "trigger": 175,
    "delay": 0.08
   },
   {
    "x": 337,
    "y": 414,
    "w": 34,
    "h": 26,
    "trigger": 247,
    "delay": 0.08
   },
   {
    "x": 600,
    "y": 414,
    "w": 48,
    "h": 26,
    "trigger": 510,
    "delay": 0.08
   }
  ],
  "hiddenPits": [],
  "pits": []
 },
 {
  "name": "Olhe para cima",
  "falling": [
   {
    "x": 330,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 242,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 570,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 475,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 430,
    "w": 68,
    "trigger": 358
   }
  ],
  "spikes": [],
  "pits": [],
  "saws": [
   {
    "x": 180,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 85
   }
  ]
 },
 {
  "name": "Chuva de pedras",
  "falling": [
   {
    "x": 290,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 210,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   },
   {
    "x": 520,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 426,
    "delay": 0.36,
    "pass": true,
    "hidden": true
   },
   {
    "x": 720,
    "y": 148,
    "w": 52,
    "h": 34,
    "trigger": 624,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 180,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 85,
    "delay": 0.08
   }
  ],
  "hiddenPits": [],
  "spikes": [],
  "pits": []
 },
 {
  "name": "Silêncio no teto",
  "platforms": [
   {
    "x": 330,
    "y": 340,
    "w": 145,
    "h": 18
   }
  ],
  "falling": [
   {
    "x": 376,
    "y": 148,
    "w": 60,
    "h": 34,
    "trigger": 230,
    "delay": 0.18,
    "pass": true,
    "hidden": true
   }
  ],
  "pits": [],
  "pop": [
   {
    "x": 180,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 85,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 615,
    "w": 88,
    "trigger": 540
   }
  ],
  "spikes": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  }
 },
 {
  "name": "Atrás da pedra",
  "falling": [
   {
    "x": 350,
    "y": 148,
    "w": 68,
    "h": 34,
    "trigger": 252,
    "delay": 0.3,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 545,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 438,
    "delay": 0.22,
    "duration": 0.8
   }
  ],
  "hiddenPits": [
   {
    "x": 220,
    "w": 68,
    "trigger": 148
   }
  ],
  "spikes": [],
  "pits": [],
  "saws": [
   {
    "x": 450,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 355
   }
  ]
 },
 {
  "name": "A última sombra",
  "hiddenPits": [
   {
    "x": 292,
    "w": 90,
    "trigger": 222
   }
  ],
  "falling": [
   {
    "x": 540,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 443,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "doorMove": {
   "trigger": 778,
   "x": 705
  },
  "pop": [
   {
    "x": 420,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 325,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": []
 },
 {
  "name": "Ponte de papel",
  "pits": [
   {
    "x": 320,
    "w": 108
   }
  ],
  "bridges": [
   {
    "x": 320,
    "y": 440,
    "w": 108,
    "h": 22,
    "trigger": 307,
    "delay": 0.2
   }
  ],
  "pop": [
   {
    "x": 760,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 665,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 570,
    "w": 68,
    "trigger": 498
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 490,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 380,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 899
  }
 },
 {
  "name": "Duas margens",
  "pits": [
   {
    "x": 532,
    "w": 124
   }
  ],
  "bridges": [
   {
    "x": 532,
    "y": 440,
    "w": 124,
    "h": 22,
    "trigger": 510,
    "delay": 0.28
   }
  ],
  "spikes": [],
  "pop": [
   {
    "x": 724,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 634,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 230,
    "w": 84,
    "trigger": 155
   }
  ],
  "falling": [
   {
    "x": 330,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 220,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Uma sala tranquila",
  "pits": [],
  "platforms": [
   {
    "x": 225,
    "y": 335,
    "w": 170,
    "h": 18
   }
  ],
  "pop": [
   {
    "x": 305,
    "y": 354,
    "w": 28,
    "h": 24,
    "trigger": 205,
    "when": "jump",
    "triggerMax": 415,
    "flip": true
   },
   {
    "x": 420,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 325,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 480,
    "w": 94,
    "trigger": 405
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 380,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 270,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 75
   }
  ]
 },
 {
  "name": "Pouso curto",
  "pits": [
   {
    "x": 475,
    "w": 102
   }
  ],
  "bridges": [
   {
    "x": 475,
    "y": 440,
    "w": 102,
    "h": 22,
    "trigger": 452,
    "delay": 0.18
   }
  ],
  "spikes": [],
  "pop": [
   {
    "x": 690,
    "y": 414,
    "w": 38,
    "h": 26,
    "trigger": 600,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 270,
    "w": 98,
    "trigger": 195
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 899
  }
 },
 {
  "name": "Sem voltar correndo",
  "pits": [
   {
    "x": 340,
    "w": 105
   }
  ],
  "bridges": [
   {
    "x": 340,
    "y": 440,
    "w": 105,
    "h": 22,
    "trigger": 310,
    "delay": 0.34
   }
  ],
  "doorMove": {
   "trigger": 780,
   "x": 610
  },
  "pop": [
   {
    "x": 710,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 615,
    "delay": 0.08
   }
  ],
  "hiddenPits": [],
  "spikes": [],
  "falling": [
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "A porta muda",
  "doorMove": {
   "trigger": 735,
   "x": 906
  },
  "hiddenPits": [
   {
    "x": 355,
    "w": 100,
    "trigger": 280
   }
  ],
  "pop": [
   {
    "x": 570,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 475,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 480,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 370,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 660,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 565
   }
  ]
 },
 {
  "name": "Saída pela esquerda",
  "start": {
   "x": 880
  },
  "door": {
   "x": 60
  },
  "pits": [],
  "spikes": [],
  "pop": [
   {
    "x": 456,
    "y": 414,
    "w": 28,
    "h": 26,
    "side": "left",
    "trigger": 574,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 600,
    "w": 110,
    "side": "left",
    "trigger": 785
   },
   {
    "x": 290,
    "w": 94,
    "side": "left",
    "trigger": 459
   }
  ],
  "doorMove": {
   "side": "left",
   "trigger": 155,
   "x": 160
  },
  "falling": [
   {
    "x": 510,
    "y": 148,
    "w": 36,
    "h": 32,
    "side": "left",
    "trigger": 656,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "A chave do caminho",
  "switches": [
   {
    "id": "a",
    "x": 486,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "gates": [
   {
    "id": "a",
    "x": 730,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "spikes": [],
  "door": {
   "lock": "a"
  },
  "pop": [
   {
    "x": 280,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 190,
    "delay": 0.08
   },
   {
    "x": 610,
    "y": 414,
    "w": 40,
    "h": 26,
    "trigger": 520,
    "delay": 0.08
   },
   {
    "x": 480,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 385,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 170,
    "w": 68,
    "trigger": 98
   }
  ],
  "pits": [],
  "falling": [
   {
    "x": 380,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 270,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Quase lá",
  "doorMove": {
   "trigger": 760,
   "x": 600
  },
  "hiddenPits": [
   {
    "x": 310,
    "w": 100,
    "trigger": 240
   }
  ],
  "pop": [
   {
    "x": 455,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 340,
    "duration": 0.9
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 690,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 580,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 750,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 655
   }
  ]
 },
 {
  "name": "Acione e volte",
  "switches": [
   {
    "id": "a",
    "x": 790,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "gates": [
   {
    "id": "a",
    "x": 470,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "door": {
   "x": 80,
   "lock": "a"
  },
  "pits": [],
  "start": {
   "x": 530
  },
  "pop": [
   {
    "x": 640,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 545,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 300,
    "w": 105,
    "side": "left",
    "trigger": 480
   }
  ],
  "spikes": [],
  "doorMove": {
   "side": "left",
   "trigger": 175,
   "x": 45
  },
  "falling": [
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "side": "left",
    "trigger": 366,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "side": "left",
    "trigger": 293
   }
  ]
 },
 {
  "name": "O chão empurra",
  "conveyors": [
   {
    "x": 260,
    "w": 240,
    "speed": 100,
    "trigger": 336.8
   }
  ],
  "pits": [],
  "spikes": [],
  "pop": [
   {
    "x": 710,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 620,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 510,
    "w": 100,
    "trigger": 435
   }
  ],
  "falling": [
   {
    "x": 630,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 520,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 220,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 125
   }
  ]
 },
 {
  "name": "Contra a corrente",
  "conveyors": [
   {
    "x": 230,
    "w": 290,
    "speed": -110,
    "trigger": 322.8
   }
  ],
  "pits": [],
  "falling": [
   {
    "x": 740,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 636,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 220,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 125,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 560,
    "w": 96,
    "trigger": 485
   }
  ],
  "spikes": [],
  "saws": [
   {
    "x": 330,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 235
   }
  ]
 },
 {
  "name": "Tudo sob controle",
  "reverseAt": 390,
  "pits": [],
  "spikes": [],
  "pop": [
   {
    "x": 500,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 410,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 260,
    "w": 82,
    "trigger": 185
   },
   {
    "x": 610,
    "w": 102,
    "trigger": 535
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 750,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 640,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Salto controlado",
  "jumpBoostAt": 300,
  "pits": [],
  "platforms": [
   {
    "x": 580,
    "y": 320,
    "w": 155,
    "h": 18
   }
  ],
  "spikes": [],
  "pop": [
   {
    "x": 600,
    "y": 338,
    "w": 115,
    "h": 24,
    "flip": true,
    "trigger": 510,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 360,
    "w": 132,
    "trigger": 285
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 720,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 610,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 220,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 125
   }
  ]
 },
 {
  "name": "O retorno invertido",
  "reverseAt": 580,
  "doorMove": {
   "trigger": 760,
   "x": 470
  },
  "spikes": [],
  "falling": [
   {
    "x": 650,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 550,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 280,
    "y": 414,
    "w": 42,
    "h": 26,
    "trigger": 190,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 750,
    "w": 68,
    "trigger": 678
   }
  ],
  "pits": []
 },
 {
  "name": "Uma escada",
  "platforms": [
   {
    "x": 260,
    "y": 386,
    "w": 85,
    "h": 20
   },
   {
    "x": 465,
    "y": 336,
    "w": 92,
    "h": 20
   },
   {
    "x": 675,
    "y": 386,
    "w": 85,
    "h": 20
   }
  ],
  "pits": [],
  "door": {
   "x": 850
  },
  "pop": [
   {
    "x": 710,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 615,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 350,
    "w": 112,
    "trigger": 275
   },
   {
    "x": 570,
    "w": 100,
    "trigger": 495
   }
  ],
  "spikes": [],
  "doorMove": {
   "trigger": 765,
   "x": 885
  },
  "falling": [
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 490,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 395
   }
  ]
 },
 {
  "name": "Sala elevada",
  "platforms": [
   {
    "x": 300,
    "y": 380,
    "w": 100,
    "h": 20
   },
   {
    "x": 510,
    "y": 330,
    "w": 110,
    "h": 20
   },
   {
    "x": 742,
    "y": 374,
    "w": 170,
    "h": 20
   }
  ],
  "pits": [],
  "door": {
   "x": 846,
   "y": 322
  },
  "pop": [
   {
    "x": 710,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 615,
    "delay": 0.08
   },
   {
    "x": 220,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 125,
    "delay": 0.08
   },
   {
    "x": 640,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 545,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 450,
    "w": 100,
    "trigger": 375
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 570,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 475
   }
  ]
 },
 {
  "name": "Escolha o pouso",
  "pits": [],
  "platforms": [
   {
    "x": 395,
    "y": 374,
    "w": 60,
    "h": 20
   }
  ],
  "pop": [
   {
    "x": 650,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 550,
    "delay": 0.22
   },
   {
    "x": 210,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 115,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 270,
    "w": 100,
    "trigger": 195
   },
   {
    "x": 490,
    "w": 100,
    "trigger": 415
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 430,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 320,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 760,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 665
   }
  ]
 },
 {
  "name": "A ponte que some",
  "pits": [
   {
    "x": 275,
    "w": 120
   }
  ],
  "bridges": [
   {
    "x": 275,
    "y": 440,
    "w": 120,
    "h": 22,
    "trigger": 255,
    "delay": 0.26
   }
  ],
  "platforms": [
   {
    "x": 445,
    "y": 374,
    "w": 78,
    "h": 20
   }
  ],
  "falling": [
   {
    "x": 735,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 640,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 220,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 125,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 585,
    "w": 110,
    "trigger": 510
   }
  ],
  "spikes": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "saws": [
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 75
   }
  ]
 },
 {
  "name": "Duas alturas",
  "platforms": [
   {
    "x": 240,
    "y": 380,
    "w": 92,
    "h": 20
   },
   {
    "x": 446,
    "y": 328,
    "w": 105,
    "h": 20
   },
   {
    "x": 660,
    "y": 380,
    "w": 220,
    "h": 20
   }
  ],
  "pits": [],
  "door": {
   "x": 814,
   "y": 328
  },
  "spikes": [],
  "pop": [
   {
    "x": 344,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 254,
    "delay": 0.08
   },
   {
    "x": 220,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 125,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 570,
    "w": 88,
    "trigger": 495
   }
  ],
  "falling": [
   {
    "x": 490,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 380,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 710,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 615
   },
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 75
   }
  ]
 },
 {
  "name": "No intervalo",
  "pulseSpikes": [
   {
    "x": 350,
    "y": 414,
    "w": 55,
    "h": 26,
    "period": 1.55,
    "on": 0.7,
    "phase": 0,
    "trigger": 265
   }
  ],
  "spikes": [],
  "pop": [
   {
    "x": 650,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 560,
    "delay": 0.08
   },
   {
    "x": 490,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 395,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 220,
    "w": 68,
    "trigger": 148
   }
  ],
  "pits": [],
  "falling": [
   {
    "x": 760,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 650,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 75
   }
  ]
 },
 {
  "name": "Ritmos diferentes",
  "pulseSpikes": [
   {
    "x": 280,
    "y": 414,
    "w": 45,
    "h": 26,
    "period": 1.8,
    "on": 0.75,
    "phase": 1.1,
    "trigger": 195
   },
   {
    "x": 580,
    "y": 414,
    "w": 65,
    "h": 26,
    "period": 1.8,
    "on": 0.75,
    "phase": 0.05,
    "trigger": 495
   }
  ],
  "pop": [
   {
    "x": 760,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 665,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 170,
    "w": 68,
    "trigger": 98
   }
  ],
  "spikes": [],
  "pits": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 490,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 380,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Passagem estreita",
  "platforms": [
   {
    "x": 260,
    "y": 338,
    "w": 170,
    "h": 18
   }
  ],
  "pulseSpikes": [
   {
    "x": 320,
    "y": 414,
    "w": 50,
    "h": 26,
    "period": 2,
    "on": 0.65,
    "phase": 0.1,
    "trigger": 235
   }
  ],
  "pits": [],
  "pop": [
   {
    "x": 170,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 75,
    "delay": 0.08
   },
   {
    "x": 540,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 445,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 605,
    "w": 104,
    "trigger": 530
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 760,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 650,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 490,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 395
   }
  ]
 },
 {
  "name": "O chão avisa",
  "hiddenPits": [
   {
    "x": 295,
    "w": 100,
    "trigger": 210
   }
  ],
  "pulseSpikes": [
   {
    "x": 532,
    "y": 414,
    "w": 65,
    "h": 26,
    "period": 1.7,
    "on": 0.65,
    "phase": 0.4,
    "trigger": 447
   }
  ],
  "falling": [
   {
    "x": 745,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 640,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 170,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 75,
    "delay": 0.08
   },
   {
    "x": 380,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 285,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": [],
  "saws": [
   {
    "x": 240,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 145
   }
  ]
 },
 {
  "name": "Ritmo e retorno",
  "pulseSpikes": [
   {
    "x": 300,
    "y": 414,
    "w": 45,
    "h": 26,
    "period": 1.9,
    "on": 0.65,
    "phase": 1.3,
    "trigger": 215
   }
  ],
  "doorMove": {
   "trigger": 770,
   "x": 570
  },
  "switches": [
   {
    "id": "a",
    "x": 695,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "door": {
   "lock": "a"
  },
  "pop": [
   {
    "x": 380,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 285,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 170,
    "w": 68,
    "trigger": 98
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 490,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 380,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 750,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 655
   }
  ]
 },
 {
  "name": "A serra atravessa",
  "saws": [
   {
    "x": 425,
    "y": 410,
    "r": 17,
    "range": 75,
    "speed": 1.8,
    "trigger": 225
   }
  ],
  "pits": [],
  "pop": [
   {
    "x": 490,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 395,
    "delay": 0.08
   },
   {
    "x": 380,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 285,
    "delay": 0.08
   },
   {
    "x": 570,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 475,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 650,
    "w": 94,
    "trigger": 575
   }
  ],
  "spikes": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 210,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 100,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Duas trajetórias",
  "saws": [
   {
    "x": 302,
    "y": 399,
    "r": 16,
    "range": 50,
    "speed": 2,
    "trigger": 127
   },
   {
    "x": 618,
    "y": 412,
    "r": 18,
    "range": 62,
    "speed": 1.45,
    "trigger": 431
   }
  ],
  "pop": [
   {
    "x": 430,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 335,
    "delay": 0.08
   },
   {
    "x": 360,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 265,
    "delay": 0.08
   },
   {
    "x": 630,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 535,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 570,
    "w": 68,
    "trigger": 498
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 330,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 220,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "A sombra da serra",
  "saws": [
   {
    "x": 430,
    "y": 351,
    "r": 18,
    "range": 110,
    "speed": 1.5,
    "trigger": 195
   }
  ],
  "platforms": [
   {
    "x": 350,
    "y": 333,
    "w": 160,
    "h": 18
   }
  ],
  "hiddenPits": [
   {
    "x": 658,
    "w": 90,
    "trigger": 580
   }
  ],
  "pop": [
   {
    "x": 220,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 125,
    "delay": 0.08
   },
   {
    "x": 540,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 445,
    "delay": 0.08
   },
   {
    "x": 720,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 625,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 330,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 220,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 390,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 280,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Pequeno refúgio",
  "saws": [
   {
    "x": 370,
    "y": 412,
    "r": 16,
    "range": 60,
    "speed": 1.65,
    "trigger": 185
   }
  ],
  "platforms": [
   {
    "x": 500,
    "y": 382,
    "w": 75,
    "h": 20
   }
  ],
  "pop": [
   {
    "x": 645,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 545,
    "delay": 0.23
   },
   {
    "x": 390,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 295,
    "delay": 0.08
   },
   {
    "x": 600,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 505,
    "delay": 0.08
   },
   {
    "x": 750,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 655,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 330,
    "w": 68,
    "trigger": 258
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Entre os dentes",
  "saws": [
   {
    "x": 300,
    "y": 410,
    "r": 16,
    "range": 44,
    "speed": 2.2,
    "trigger": 131
   },
   {
    "x": 715,
    "y": 352,
    "r": 17,
    "range": 50,
    "speed": 1.8,
    "trigger": 540
   }
  ],
  "pits": [],
  "doorMove": {
   "trigger": 780,
   "x": 610
  },
  "pop": [
   {
    "x": 270,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 175,
    "delay": 0.08
   },
   {
    "x": 330,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 235,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 485,
    "w": 104,
    "trigger": 410
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 210,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 100,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ]
 },
 {
  "name": "Boas maneiras",
  "switches": [
   {
    "id": "a",
    "x": 280,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "gates": [
   {
    "id": "a",
    "x": 520,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "hiddenPits": [
   {
    "x": 625,
    "w": 105,
    "trigger": 540
   }
  ],
  "door": {
   "lock": "a"
  },
  "pop": [
   {
    "x": 760,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 665,
    "delay": 0.08
   },
   {
    "x": 270,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 175,
    "delay": 0.08
   },
   {
    "x": 420,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 325,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": [],
  "falling": [
   {
    "x": 380,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 270,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "saws": [
   {
    "x": 210,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 115
   }
  ]
 },
 {
  "name": "A chave na plataforma",
  "switches": [
   {
    "id": "a",
    "x": 410,
    "y": 368,
    "w": 34,
    "h": 6
   }
  ],
  "platforms": [
   {
    "x": 350,
    "y": 374,
    "w": 150,
    "h": 20
   }
  ],
  "gates": [
   {
    "id": "a",
    "x": 710,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "spikes": [],
  "door": {
   "lock": "a"
  },
  "pop": [
   {
    "x": 580,
    "y": 414,
    "w": 42,
    "h": 26,
    "trigger": 490,
    "delay": 0.08
   },
   {
    "x": 660,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 565,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 170,
    "w": 68,
    "trigger": 98
   }
  ],
  "pits": [],
  "falling": [
   {
    "x": 760,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 650,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 480,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 370,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 270,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 175
   },
   {
    "x": 330,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 235
   }
  ]
 },
 {
  "name": "Duas fechaduras",
  "switches": [
   {
    "id": "a",
    "x": 260,
    "y": 434,
    "w": 34,
    "h": 6
   },
   {
    "id": "b",
    "x": 570,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "gates": [
   {
    "id": "a",
    "x": 420,
    "y": 310,
    "w": 20,
    "h": 130
   },
   {
    "id": "b",
    "x": 740,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "pits": [],
  "door": {
   "lock": "b"
  },
  "pop": [
   {
    "x": 170,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 75,
    "delay": 0.08
   },
   {
    "x": 390,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 295,
    "delay": 0.08
   },
   {
    "x": 540,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 445,
    "delay": 0.08
   },
   {
    "x": 690,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 595,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 460,
    "w": 78,
    "trigger": 385
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 640,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 530,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 330,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 235
   }
  ]
 },
 {
  "name": "Caminho de casa",
  "start": {
   "x": 480
  },
  "switches": [
   {
    "id": "a",
    "x": 185,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "gates": [
   {
    "id": "a",
    "x": 655,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "pits": [],
  "pop": [
   {
    "x": 735,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 650,
    "delay": 0.08
   },
   {
    "x": 660,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 565,
    "delay": 0.08
   },
   {
    "x": 220,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "side": "left",
    "trigger": 373,
    "delay": 0.08
   }
  ],
  "door": {
   "lock": "a"
  },
  "hiddenPits": [
   {
    "x": 300,
    "w": 90,
    "side": "left",
    "trigger": 465
   }
  ],
  "spikes": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 120,
    "y": 148,
    "w": 36,
    "h": 32,
    "side": "left",
    "trigger": 266,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 600,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 505
   }
  ]
 },
 {
  "name": "Volta com a chave",
  "switches": [
   {
    "id": "a",
    "x": 825,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "start": {
   "x": 450
  },
  "door": {
   "x": 85,
   "lock": "a"
  },
  "pits": [],
  "spikes": [],
  "falling": [
   {
    "x": 535,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 470,
    "delay": 0.1,
    "pass": true,
    "duration": 1.5,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 650,
    "y": 414,
    "w": 40,
    "h": 26,
    "trigger": 560,
    "delay": 0.08
   },
   {
    "x": 720,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 625,
    "delay": 0.08
   },
   {
    "x": 220,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "side": "left",
    "trigger": 373,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 265,
    "w": 98,
    "side": "left",
    "trigger": 438
   }
  ],
  "saws": [
   {
    "x": 600,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 505
   },
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "side": "left",
    "trigger": 293
   }
  ]
 },
 {
  "name": "Tudo normal",
  "platforms": [
   {
    "x": 265,
    "y": 338,
    "w": 145,
    "h": 18
   }
  ],
  "pop": [
   {
    "x": 320,
    "y": 356,
    "w": 28,
    "h": 24,
    "trigger": 210,
    "when": "jump",
    "triggerMax": 440,
    "flip": true
   },
   {
    "x": 605,
    "y": 414,
    "w": 50,
    "h": 26,
    "trigger": 515,
    "delay": 0.08
   },
   {
    "x": 450,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 355,
    "delay": 0.08
   },
   {
    "x": 170,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 75,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "hiddenPits": [
   {
    "x": 760,
    "w": 68,
    "trigger": 688
   }
  ],
  "pits": [],
  "falling": [
   {
    "x": 430,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 320,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 270,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 160,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 690,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 595
   }
  ]
 },
 {
  "name": "Bem-vindo de volta",
  "pits": [],
  "pop": [
   {
    "x": 450,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 374,
    "when": "land",
    "triggerMax": 550,
    "delay": 0.25
   },
   {
    "x": 680,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 590,
    "delay": 0.08
   },
   {
    "x": 420,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 325,
    "delay": 0.08
   },
   {
    "x": 750,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 655,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "hiddenPits": [
   {
    "x": 275,
    "w": 96,
    "trigger": 200
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 390,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 280,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 540,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 445
   }
  ]
 },
 {
  "name": "A pedra e o buraco",
  "hiddenPits": [
   {
    "x": 330,
    "w": 105,
    "trigger": 250
   }
  ],
  "falling": [
   {
    "x": 520,
    "y": 148,
    "w": 55,
    "h": 34,
    "trigger": 410,
    "delay": 0.38,
    "pass": true,
    "hidden": true
   }
  ],
  "pulseSpikes": [
   {
    "x": 708,
    "y": 414,
    "w": 40,
    "h": 26,
    "period": 1.8,
    "on": 0.7,
    "phase": 0.4,
    "trigger": 623
   }
  ],
  "pop": [
   {
    "x": 600,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 505,
    "delay": 0.08
   },
   {
    "x": 420,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 325,
    "delay": 0.08
   },
   {
    "x": 630,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 535,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": [],
  "saws": [
   {
    "x": 220,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 125
   }
  ],
  "doorMove": {
   "trigger": 779,
   "x": 650
  }
 },
 {
  "name": "Ponte contra o tempo",
  "pits": [
   {
    "x": 310,
    "w": 112
   }
  ],
  "bridges": [
   {
    "x": 310,
    "y": 440,
    "w": 112,
    "h": 22,
    "trigger": 290,
    "delay": 0.2
   }
  ],
  "conveyors": [
   {
    "x": 430,
    "w": 165,
    "speed": 95,
    "trigger": 482.8
   }
  ],
  "spikes": [],
  "pop": [
   {
    "x": 765,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 675,
    "delay": 0.08
   },
   {
    "x": 660,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 565,
    "delay": 0.08
   },
   {
    "x": 270,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 175,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 600,
    "w": 106,
    "trigger": 525
   }
  ],
  "falling": [
   {
    "x": 540,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 430,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 220,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 125
   }
  ]
 },
 {
  "name": "Uma escolha simples",
  "platforms": [
   {
    "x": 315,
    "y": 380,
    "w": 105,
    "h": 20
   },
   {
    "x": 580,
    "y": 380,
    "w": 105,
    "h": 20
   }
  ],
  "pits": [],
  "pop": [
   {
    "x": 346,
    "y": 294,
    "w": 28,
    "h": 24,
    "trigger": 240,
    "when": "jump",
    "triggerMax": 460,
    "flip": true
   },
   {
    "x": 220,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 125,
    "delay": 0.08
   }
  ],
  "doorMove": {
   "trigger": 780,
   "x": 720
  },
  "hiddenPits": [
   {
    "x": 450,
    "w": 102,
    "trigger": 375
   },
   {
    "x": 300,
    "w": 68,
    "trigger": 228
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 640,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 530,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 220,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 110,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 570,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 460,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 570,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 475
   }
  ]
 },
 {
  "name": "Todas as margens",
  "pits": [
   {
    "x": 475,
    "w": 106
   }
  ],
  "bridges": [
   {
    "x": 475,
    "y": 440,
    "w": 106,
    "h": 22,
    "trigger": 450,
    "delay": 0.23
   }
  ],
  "pop": [
   {
    "x": 430,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 335,
    "delay": 0.08
   },
   {
    "x": 510,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 415,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 240,
    "w": 94,
    "trigger": 165
   },
   {
    "x": 708,
    "w": 90,
    "trigger": 633
   }
  ],
  "spikes": [],
  "falling": [
   {
    "x": 360,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 250,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "saws": [
   {
    "x": 170,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 75
   }
  ],
  "doorMove": {
   "trigger": 834,
   "x": 764
  }
 },
 {
  "name": "Três tempos",
  "falling": [
   {
    "x": 280,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 190,
    "delay": 0.1,
    "pass": true,
    "hidden": true
   },
   {
    "x": 550,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 440,
    "delay": 0.4,
    "pass": true,
    "hidden": true
   }
  ],
  "pulseSpikes": [
   {
    "x": 720,
    "y": 414,
    "w": 48,
    "h": 26,
    "period": 1.6,
    "on": 0.6,
    "phase": 0.4,
    "trigger": 635
   }
  ],
  "spikes": [],
  "pop": [
   {
    "x": 405,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 315,
    "delay": 0.08
   },
   {
    "x": 600,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 505,
    "delay": 0.08
   },
   {
    "x": 330,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 235,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 170,
    "w": 68,
    "trigger": 98
   }
  ],
  "pits": [],
  "saws": [
   {
    "x": 630,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 535
   }
  ]
 },
 {
  "name": "A última chave",
  "switches": [
   {
    "id": "a",
    "x": 490,
    "y": 368,
    "w": 34,
    "h": 6
   }
  ],
  "platforms": [
   {
    "x": 430,
    "y": 374,
    "w": 150,
    "h": 20
   }
  ],
  "pits": [],
  "gates": [
   {
    "id": "a",
    "x": 740,
    "y": 310,
    "w": 20,
    "h": 130
   }
  ],
  "door": {
   "lock": "a"
  },
  "saws": [
   {
    "x": 665,
    "y": 414,
    "r": 16,
    "range": 35,
    "speed": 2,
    "trigger": 505
   }
  ],
  "pop": [
   {
    "x": 170,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 75,
    "delay": 0.08
   },
   {
    "x": 690,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 595,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 300,
    "w": 95,
    "trigger": 225
   }
  ],
  "spikes": [],
  "doorMove": {
   "trigger": 779,
   "x": 899
  },
  "falling": [
   {
    "x": 570,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 460,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   },
   {
    "x": 430,
    "y": 148,
    "w": 36,
    "h": 32,
    "trigger": 320,
    "delay": 0.12,
    "pass": true,
    "hidden": true
   }
  ],
  "reverseAt": 660
 },
 {
  "name": "Piloto automático",
  "reverseAt": 470,
  "conveyors": [
   {
    "x": 215,
    "w": 195,
    "speed": -70,
    "trigger": 277.4
   }
  ],
  "pits": [],
  "falling": [
   {
    "x": 745,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 650,
    "delay": 0.3,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 430,
    "y": 414,
    "w": 28,
    "h": 26,
    "trigger": 335,
    "delay": 0.08
   },
   {
    "x": 630,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 535,
    "delay": 0.08
   },
   {
    "x": 490,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 395,
    "delay": 0.08
   },
   {
    "x": 270,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 175,
    "delay": 0.08
   }
  ],
  "hiddenPits": [
   {
    "x": 550,
    "w": 112,
    "trigger": 475
   }
  ],
  "spikes": [],
  "saws": [
   {
    "x": 220,
    "y": 410,
    "r": 14,
    "range": 22,
    "speed": 2.1,
    "trigger": 125
   }
  ]
 },
 {
  "name": "Pode confiar",
  "hiddenPits": [
   {
    "x": 285,
    "w": 95,
    "trigger": 210
   },
   {
    "x": 150,
    "w": 68,
    "trigger": 78
   }
  ],
  "pulseSpikes": [
   {
    "x": 475,
    "y": 414,
    "w": 42,
    "h": 26,
    "period": 1.8,
    "on": 0.65,
    "phase": 0.3,
    "trigger": 390
   }
  ],
  "switches": [
   {
    "id": "a",
    "x": 740,
    "y": 434,
    "w": 34,
    "h": 6
   }
  ],
  "door": {
   "lock": "a"
  },
  "doorMove": {
   "trigger": 800,
   "x": 620
  },
  "falling": [
   {
    "x": 540,
    "y": 148,
    "w": 42,
    "h": 34,
    "trigger": 450,
    "delay": 0.35,
    "pass": true,
    "hidden": true
   }
  ],
  "pop": [
   {
    "x": 720,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 625,
    "delay": 0.08
   },
   {
    "x": 220,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 125,
    "delay": 0.08
   },
   {
    "x": 380,
    "y": 305,
    "w": 58,
    "h": 22,
    "flip": true,
    "trigger": 285,
    "delay": 0.08
   }
  ],
  "spikes": [],
  "pits": []
 }
];
ROOMS.push(...SALAS_BALITU);

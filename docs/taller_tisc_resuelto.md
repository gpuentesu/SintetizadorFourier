# Taller de Teoria de la Informacion y Sistemas de Comunicacion (TISC)

Desarrollo completo y paso a paso de los 5 puntos del taller (`TALLER TISC 25 11 26.pdf`), mostrando el despeje y transformacion de cada formula hasta el resultado numerico final.

---

## Punto 1: Calculo de la entropia de una fuente discreta

**Datos dados:**
La fuente discreta sin memoria emite tres simblos $S = \{A, B, C\}$ con sus porbabilidades:
$$p(A) = 0.5, \qquad p(B) = 0.3, \qquad p(C) = 0.2$$

**Paso 0 — Verificar que es una distribucion de probabilidad valida:**
$$\sum_{i=1}^{3} p(x_i) = 0.5 + 0.3 + 0.2 = 1.0$$
Como da exactamente 1 y todas son positivas, la distribucion esta bien planteada.

**Paso 1 — Formula general y transformacion algebraica:**
Partimos de la definicion de entropia de Shannon:
$$H(X) = \sum_{i=1}^{n} p(x_i)\cdot I(x_i) = \sum_{i=1}^{n} p(x_i)\cdot \log_2\!\left(\frac{1}{p(x_i)}\right)$$

Usando la propiedad de logaritmos $\log_2(1/p) = \log_2(p^{-1}) = -\log_2(p)$, la ecuacion queda en su forma clasica:
$$H(X) = -\sum_{i=1}^{n} p(x_i)\cdot \log_2(p(x_i))$$

Como casi todas las calculadoras cientificas traen $\ln$ (base $e$) y $\log_{10}$, aplico la formula de cambio de base para cada termino:
$$\log_2(u) = \frac{\ln(u)}{\ln(2)}, \qquad \text{donde } \ln(2) \approx 0.693147$$

Expandiendo la sumatoria para $A, B, C$:
$$H(X) = -p(A)\log_2 p(A) - p(B)\log_2 p(B) - p(C)\log_2 p(C)$$
$$H(X) = -\left[ 0.5\cdot \frac{\ln(0.5)}{\ln(2)} + 0.3\cdot \frac{\ln(0.3)}{\ln(2)} + 0.2\cdot \frac{\ln(0.2)}{\ln(2)} \right]$$

**Paso 2 — Calculo detallado de cada termino:**

1. **Simbolo A ($p(A) = 0.5 = 2^{-1}$):**
   $$\log_2(0.5) = \log_2(2^{-1}) = -1.000000$$
   $$I(A) = -\log_2(0.5) = 1.000000\text{ bits}$$
   $$\text{Aporte}_A = p(A)\cdot I(A) = 0.5 \times 1.000000 = 0.500000$$

2. **Simbolo B ($p(B) = 0.3$):**
   $$\ln(0.3) \approx -1.203973$$
   $$\log_2(0.3) = \frac{-1.203973}{0.693147} \approx -1.736966$$
   $$I(B) = -(-1.736966) = 1.736966\text{ bits}$$
   $$\text{Aporte}_B = 0.3 \times 1.736966 = 0.521090$$

3. **Simbolo C ($p(C) = 0.2$):**
   $$\ln(0.2) \approx -1.609438$$
   $$\log_2(0.2) = \frac{-1.609438}{0.693147} \approx -2.321928$$
   $$I(C) = -(-2.321928) = 2.321928\text{ bits}$$
   $$\text{Aporte}_C = 0.2 \times 2.321928 = 0.464386$$

**Paso 3 — Suma final y comparacion con la entropia maxima:**
$$H(X) = 0.500000 + 0.521090 + 0.464386 = \mathbf{1.485476\text{ bits/simbolo}}$$

Para revisar que tenga sentido fisico, la entropia maxima de una fuente de 3 simblos equiprobables seria:
$$H_{\max} = \log_2(3) = \frac{\ln(3)}{\ln(2)} = \frac{1.098612}{0.693147} \approx 1.584963\text{ bits/simbolo}$$
Como $0 \le 1.4855 \le 1.5850$, el valor es totalmente consistente (da un poquito menos que $H_{\max}$ porque $A$ sale mas seguido que $C$).

**Respuesta Punto 1:** **$H(X) \approx 1.4855\text{ bits/simbolo}$**.

---

## Punto 2: En que consiste el algortimo de Huffman y codigo del ejemplo anterior

### Explicacion del algortimo de Huffman
El algortimo de Huffman es una tecnica de codificacion de fuente **sin perdida** creada por David Huffman en 1952. Su meta es acercar la longitud media de un codigo binario lo mas posible a la entropia $H(X)$ de la fuente (cumpliendo el Primer Teorema de Shannon: $H(X) \le L < H(X) + 1$).

Funciona asignando palabras de codigo mas cortas a los simbolos con mayor probabilidad y palabras mas largas a los que aparecen menos. Ademas garantiza la **propiedad de prefijo** (ningun codigo es el inicio de otro), lo cual permite que el receptor decodifique la cadena de bits de manera instantanea sin necesidad de poner separadores entre letras.

**Procedimiento general:**
1. Se ordenan los simbolos de mayor a menor porbabilidad.
2. Se escogen los dos simbolos con menor probabilidad y se fusionan en un nodo padre cuya probabilidad es la suma de ambos.
3. Ese nodo padre reemplaza a los dos hijos en la lista y se repite el paso 2 hasta quedar con un unico nodo raiz de probabilidad $1.0$.
4. En cada bifurcacion del arbol se etiqueta una rama con `0` y la otra con `1`. El codigo de cada simbolo se lee bajando desde la raiz hasta su hoja.

### Aplicacion paso a paso al ejemplo del Punto 1 ($A=0.5,\ B=0.3,\ C=0.2$)

- **Iteracion 1:** Lista ordenada: $[A(0.5),\ B(0.3),\ C(0.2)]$.
  Tomo los dos ultimos ($B$ y $C$) y los sumo:
  $$P(BC) = 0.3 + 0.2 = 0.5$$
- **Iteracion 2:** Lista nueva: $[A(0.5),\ BC(0.5)]$.
  Solo quedan dos nodos, los sumo y llego a la raiz:
  $$P(\text{Raiz}) = 0.5 + 0.5 = 1.0$$

**Arbol resultante:**

```text
          Raiz (1.0)
          /        \
        0/          \1
      A(0.5)       BC(0.5)
                   /     \
                 0/       \1
               B(0.3)    C(0.2)
```

| Simbolo | Probabilidad $p_i$ | Codigo Huffman | Longitud $l_i$ (bits) | $p_i \cdot l_i$ |
| :---: | :---: | :---: | :---: | :---: |
| A | $0.5$ | `0` | 1 | $0.5 \times 1 = 0.50$ |
| B | $0.3$ | `10` | 2 | $0.3 \times 2 = 0.60$ |
| C | $0.2$ | `11` | 2 | $0.2 \times 2 = 0.40$ |

**Verificacion con la desigualdad de Kraft-McMillan** (para confirmar que es un codigo prefijo valido):
$$\sum_{i=1}^{3} 2^{-l_i} = 2^{-1} + 2^{-2} + 2^{-2} = 0.5 + 0.25 + 0.25 = 1 \le 1 \quad \checkmark$$

**Longitud media $L$, eficiencia $\eta$ y redundancia:**
$$L = \sum_{i=1}^{3} p_i l_i = 0.50 + 0.60 + 0.40 = \mathbf{1.50\text{ bits/simbolo}}$$
$$\eta = \frac{H(X)}{L}\times 100\% = \frac{1.485476}{1.50}\times 100\% \approx \mathbf{99.03\%}$$
$$\text{Redundancia en bits} = L - H(X) = 1.50 - 1.485476 = 0.0145\text{ bits/simbolo}$$

---

## Punto 3: Entropia de la estacion meteorologica y codigo Huffman

**Datos del enunciado:**
$S = \{\text{Soleado}, \text{Nublado}, \text{Lluvioso}, \text{Tormenta}\}$ con:
$$P(\text{Soleado}) = 0.50 = \frac{1}{2} = 2^{-1}$$
$$P(\text{Nublado}) = 0.25 = \frac{1}{4} = 2^{-2}$$
$$P(\text{Lluvioso}) = 0.125 = \frac{1}{8} = 2^{-3}$$
$$P(\text{Tormenta}) = 0.125 = \frac{1}{8} = 2^{-3}$$

Verifico suma: $0.50 + 0.25 + 0.125 + 0.125 = 1.000$.

### Parte 1: Cantidad de informacion propia $I(x_i)$ paso a paso
Usamos la formula $I(x_i) = -\log_2(P(x_i))$. Como cada probabilidad es de la forma $2^{-k}$, aplico la propiedad $-\log_2(2^{-k}) = -(-k)\log_2(2) = k$:

- **Soleado:** $I(\text{Soleado}) = -\log_2(0.50) = -\log_2(2^{-1}) = 1\cdot \log_2(2) = \mathbf{1\text{ bit}}$
- **Nublado:** $I(\text{Nublado}) = -\log_2(0.25) = -\log_2(2^{-2}) = 2\cdot \log_2(2) = \mathbf{2\text{ bits}}$
- **Lluvioso:** $I(\text{Lluvioso}) = -\log_2(0.125) = -\log_2(2^{-3}) = 3\cdot \log_2(2) = \mathbf{3\text{ bits}}$
- **Tormenta:** $I(\text{Tormenta}) = -\log_2(0.125) = -\log_2(2^{-3}) = 3\cdot \log_2(2) = \mathbf{3\text{ bits}}$

### Parte 2: Entropia total $H(X)$
Sustituimos cada par $(P_i, I_i)$ en $H(X) = \sum P(x_i)I(x_i)$:
$$H(X) = (0.50)(1) + (0.25)(2) + (0.125)(3) + (0.125)(3)$$
$$H(X) = 0.500 + 0.500 + 0.375 + 0.375 = \mathbf{1.75\text{ bits/simbolo}}$$

### Parte 3: Construccion del arbol y coodigo Huffman
- **Paso 1:** Lista: $[\text{Soleado}(0.50),\ \text{Nublado}(0.25),\ \text{Lluvioso}(0.125),\ \text{Tormenta}(0.125)]$.
  Uno los dos menores: Lluvioso + Tormenta $\rightarrow LT = 0.125 + 0.125 = 0.25$.
- **Paso 2:** Lista nueva: $[\text{Soleado}(0.50),\ \text{Nublado}(0.25),\ LT(0.25)]$.
  Uno los dos menores: Nublado + $LT \rightarrow NLT = 0.25 + 0.25 = 0.50$.
- **Paso 3:** Lista nueva: $[\text{Soleado}(0.50),\ NLT(0.50)]$.
  Los sumo: $\text{Raiz} = 0.50 + 0.50 = 1.00$.

```text
             Raiz (1.00)
             /         \
           0/           \1
    Soleado(0.50)     NLT(0.50)
                      /       \
                    0/         \1
             Nublado(0.25)    LT(0.25)
                              /      \
                            0/        \1
                    Lluvioso(0.125)  Tormenta(0.125)
```

| Estado del clima | $P(x_i)$ | $I(x_i)$ | Codigo Huffman | $l_i$ | $P(x_i)\cdot l_i$ |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Soleado | $0.500$ | $1$ bit | `0` | 1 | $0.500$ |
| Nublado | $0.250$ | $2$ bits | `10` | 2 | $0.500$ |
| Lluvioso | $0.125$ | $3$ bits | `110` | 3 | $0.375$ |
| Tormenta | $0.125$ | $3$ bits | `111` | 3 | $0.375$ |

**Comprobacion Kraft y Eficiencia:**
- Kraft: $2^{-1} + 2^{-2} + 2^{-3} + 2^{-3} = 0.5 + 0.25 + 0.125 + 0.125 = 1 \le 1$.
- Longitud media: $L = 0.500 + 0.500 + 0.375 + 0.375 = \mathbf{1.75\text{ bits/simbolo}}$.
- Eficiencia: $\eta = \frac{1.75}{1.75} \times 100\% = \mathbf{100\%}$ (codigo compacto optimo, porque la distribucion es diadica).
- Comparado con codigo de longitud fija (4 simbolos $\implies \log_2(4) = 2$ bits siempre), nos ahorramos $\frac{2 - 1.75}{2} \times 100\% = 12.5\%$ de bits.

---

## Punto 4: Compresion sin perdida con Huffman (5 simbolos)

**Datos:** $S = \{A, B, C, D, E\}$ con:
$$P(A)=0.40, \quad P(B)=0.25, \quad P(C)=0.20, \quad P(D)=0.10, \quad P(E)=0.05$$
Verifico suma: $0.40 + 0.25 + 0.20 + 0.10 + 0.05 = 1.00$.

### Paso 1: Construccion paso a paso del arbol Huffman
1. **Lista inicial ordenada:** $[A(0.40),\ B(0.25),\ C(0.20),\ D(0.10),\ E(0.05)]$.
   Uno los dos menores ($D$ y $E$): $DE = 0.10 + 0.05 = 0.15$.
2. **Lista 2 ordenada:** $[A(0.40),\ B(0.25),\ C(0.20),\ DE(0.15)]$.
   Uno los dos menores ($C$ y $DE$): $CDE = 0.20 + 0.15 = 0.35$.
3. **Lista 3 ordenada:** $[A(0.40),\ CDE(0.35),\ B(0.25)]$.
   Ojo aqui: los dos menores son $CDE(0.35)$ y $B(0.25)$, no $A$. Los uno: $BCDE = 0.25 + 0.35 = 0.60$.
4. **Lista 4 ordenada:** $[BCDE(0.60),\ A(0.40)]$.
   Los sumo para sacar la raiz: $\text{Raiz} = 0.60 + 0.40 = 1.00$.

```text
             Raiz (1.00)
             /         \
           0/           \1
        A(0.40)      BCDE(0.60)
                     /        \
                   0/          \1
                 B(0.25)     CDE(0.35)
                             /       \
                           0/         \1
                         C(0.20)    DE(0.15)
                                    /      \
                                  0/        \1
                                D(0.10)   E(0.05)
```

### Paso 2: Longitud media $L$ y chequeo de Kraft
$$L = \sum_{i=1}^{5} P_i \cdot l_i = (0.40)(1) + (0.25)(2) + (0.20)(3) + (0.10)(4) + (0.05)(4)$$
$$L = 0.40 + 0.50 + 0.60 + 0.40 + 0.20 = \mathbf{2.10\text{ bits/simbolo}}$$

Verificacion de Kraft:
$$\sum 2^{-l_i} = 2^{-1} + 2^{-2} + 2^{-3} + 2^{-4} + 2^{-4} = 0.5 + 0.25 + 0.125 + 0.0625 + 0.0625 = 1 \le 1 \quad \checkmark$$

### Paso 3: Calculo detallado de la entropia $H(X)$
Transformo cada logaritmo con $\log_2(p) = \frac{\ln(p)}{0.693147}$:

- **A ($0.40$):** $\ln(0.40) \approx -0.916291 \implies \log_2(0.40) \approx -1.321928 \implies -0.40(-1.321928) = 0.528771$
- **B ($0.25$):** $\log_2(0.25) = \log_2(2^{-2}) = -2.000000 \implies -0.25(-2.000000) = 0.500000$
- **C ($0.20$):** $\ln(0.20) \approx -1.609438 \implies \log_2(0.20) \approx -2.321928 \implies -0.20(-2.321928) = 0.464386$
- **D ($0.10$):** $\ln(0.10) \approx -2.302585 \implies \log_2(0.10) \approx -3.321928 \implies -0.10(-3.321928) = 0.332193$
- **E ($0.05$):** $\ln(0.05) \approx -2.995732 \implies \log_2(0.05) \approx -4.321928 \implies -0.05(-4.321928) = 0.216096$

Sumando los 5 aportes:
$$H(X) = 0.528771 + 0.500000 + 0.464386 + 0.332193 + 0.216096 = \mathbf{2.041446\text{ bits/simbolo}}$$

### Paso 4: Eficiencia $\eta$, redundancia y ahorro frente a longitud fija

| Simbolo | $P_i$ | $I(x_i)$ (bits) | Codigo | $l_i$ | $P_i l_i$ |
| :---: | :---: | :---: | :---: | :---: | :---: |
| A | $0.40$ | $1.3219$ | `0` | 1 | $0.40$ |
| B | $0.25$ | $2.0000$ | `10` | 2 | $0.50$ |
| C | $0.20$ | $2.3219$ | `110` | 3 | $0.60$ |
| D | $0.10$ | $3.3219$ | `1110` | 4 | $0.40$ |
| E | $0.05$ | $4.3219$ | `1111` | 4 | $0.20$ |

$$\eta = \frac{H(X)}{L} \times 100\% = \frac{2.041446}{2.10} \times 100\% = \mathbf{97.21\%}$$
$$\text{Redundancia} = 100\% - 97.21\% = \mathbf{2.79\%}$$

Si no usaramos Huffman y codificaramos los 5 simblos a longitud fija, necesitariamos $\lceil \log_2(5) \rceil = 3\text{ bits/simbolo}$. Con Huffman bajamos de $3$ a $2.10\text{ bits/simbolo}$, logrando una reduccion del:
$$\text{Ahorro} = \frac{3 - 2.10}{3}\times 100\% = \mathbf{30.0\%}$$

---

## Punto 5: Capacidad de un canal continuo con ruido (Teorema de Shannon-Hartley)

**Datos del enlace inalambrico:**
- Ancho de banda: $B = 20\text{ kHz} = 20 \times 10^3\text{ Hz} = 20\,000\text{ Hz}$
- Relacion señal a ruido: $\text{SNR}_{\text{dB}} = 30\text{ dB}$

### Paso 1: Formula del teorema y despeje del SNR lineal
El teorema de Shannon-Hartley para un canal AWGN continuo establece:
$$C = B \cdot \log_2\!\left(1 + \frac{S}{N}\right) = B \cdot \log_2(1 + \text{SNR}_{\text{lin}})$$

Como el dato viene en decibelios ($\text{dB}$), debemos transformarlo primero a relacion de potencias lineal usando la definicion de decibelio:
$$\text{SNR}_{\text{dB}} = 10\cdot \log_{10}(\text{SNR}_{\text{lin}})$$

Despejo $\text{SNR}_{\text{lin}}$ paso a paso:
$$\frac{\text{SNR}_{\text{dB}}}{10} = \log_{10}(\text{SNR}_{\text{lin}})$$
$$10^{\left(\frac{\text{SNR}_{\text{dB}}}{10}\right)} = \text{SNR}_{\text{lin}}$$

Reemplazo $\text{SNR}_{\text{dB}} = 30$:
$$\text{SNR}_{\text{lin}} = 10^{\frac{30}{10}} = 10^{3} = \mathbf{1000}$$
*(Es decir, la potencia de la señal es 1000 veces mas grande que la potencia del ruido).*

### Paso 2: Sustitucion en Shannon-Hartley y cambio de base del logaritmo
$$C = 20\,000 \cdot \log_2(1 + 1000) = 20\,000 \cdot \log_2(1001)$$

Paso $\log_2(1001)$ a logaritmo natural:
$$\log_2(1001) = \frac{\ln(1001)}{\ln(2)} = \frac{6.908755}{0.693147} \approx 9.967226\text{ bits/s/Hz}$$

*(Este valor de $9.967\text{ bps/Hz}$ tambien representa la eficiencia espectral maxima $C/B$ del enlace).*

### Paso 3: Multiplicacion final y conversion de unidades
$$C = 20\,000\text{ Hz} \times 9.967226\text{ bits/ciclo} = \mathbf{199\,344.53\text{ bps}}$$

Expresado en unidades equivalentes utiles:
- En bits por segundo: **$199\,344.53\text{ bps}$**
- En kilobits por segundo: $\dfrac{199\,344.53}{1000} \approx \mathbf{199.345\text{ kbps}}$
- En kilobytes por segundo: $\dfrac{199\,344.53}{8 \times 1000} \approx \mathbf{24.92\text{ KB/s}}$

**Respuesta Punto 5:** La capacidad maxima teorica del canal es **$C \approx 199\,344.53\text{ bps}$** (por encima de esta tasa es teoricamente imposible transmitir con probabilidad de error arbitrariamente pequeña en ese canal).

**rules**
alwahys use the .nds file inside the workspace folder as the model. If possible, use the originial dialogue or animations without changing them. However, when creating custom elements, follow the set guideline.

current plan

**format for trainer info**
(trainer name)
(dialogue: each line change is a new text box.)
(pokemon: there is one starting pokemon, and the rest is sent out according to the player's pokemon's type, exactly the same way it happens in the original games)

replace the big four with the following trainers:

1. 전교 1등
- dialogue
(before battle)
나한테 도전하겠다고?
좋아, 넌 나를 이기지 못할거야.
(after battle)
내가 너한테 지다니...
하, 어쩌피 넌 대학도 못갈거잖아...!
- pokemon
(starting) 북수리
전교 2등
과학괴물
입시의 악마

2. 배틀냥이
- dialogue
(before battle)
너, 챔피언에 도전하는거지? 그래...
먼저 나부터 이겨야할텐데?
포켓몬 악셀...!
(after battle)
... ... ...
...굉장한 실력이군.
- pokemon
(starting) 클로드
제미나이
챗지피티

3. 오타쿠
- dialogue
(before)
에에~?
북곽쿤, 여기까지 오다니...
정말 대단하잖아...!
후후... 내가 나설 때가 왔군.
(after)
대단해, 북곽쿤...! 정말 대단해...
어쩌면... 북곽쿤은
"포켓몬 챔피언"이 될 수 있을지도...!
- pokemon
(starting) 레제
샌즈
초호기
리바이
루피

4. 선생님
- dialogue
(before)
오오... 용케 나에게까지 왔구나.
내가 마지막 사천왕이다.
즉 나를 이기면 챔피언에게 도전할 수 있는거지.
부디... 너의 최선을 보여다오.
(after)
강해... 정말 강해.
너는 이미 나를 뛰어넘었구나.
자, 이제 나아가렴...
꼭 챔피언이 되거라.
- pokemon
(starting) 내신의 악마
전교 2등
북수리
분필몬
수학괴물

replace the champion with the following trainer:
교육부장관
- dialogue
(before)
여기까지 온 거 축하드립니다.
저는 우리나라의 교육부장관이자, 포켓몬 챔피언입니다.
저를 이기신다면... 당신이 챔피언이 되겠지요.
자, 이제...!
(after)
아아... 우리나라의 미래가 밝군요.
당신은 정말 강합니다.
새로운 챔피언이 되신 것을 축하드립니다!
- pokemon
(starting) 특이점
시험의 악마


**pokemons**

*format*
(name)
(design reference: only when there is one)
(type)
(stats: HP/Attack/Defense/Speed in order)
(moves: name/type/power/accuracy/PP/Description in order, any special mechanic will be described in English)

1. 북수리
design reference: https://www.instagram.com/p/Df860wan4_d/?img_index=1 
비행
84/98/70/80
밤새기/노말/-/100/15/잠을 자지 않아 예민해져 공격이 크게 오르지만, 방어가 떨어진다.
낮잠/노말/-/100/15/'잠듦' 상태가 되어, 깨어날 때까지 매 턴마다 HP를 20씩 회복한다.
태풍/비행/85/90/5/날개로 큰 태풍을 일으켜 적을 공격한다.
공습/불/70/95/20/하늘에서 폭탄을 떨어트려 적을 공격한다.

2. 전교 2등
악
73/86/88/60
밤새기/노말/-/100/15/잠을 자지 않아 예민해져 공격이 크게 오르지만, 방어가 떨어진다.
우월감/악/70/100/20/자신의 성적으로 우월감을 느끼고 상대에게 열등감을 준다.
맞짱/격투/55/90/30/상대를 때려 공격한다.
문제 내기/에스퍼/20/90/15/상대에게 매우 어려운 문제를 내 혼란 상태에 빠트린다. (gives the opponent the 'confused' status)

3. 과학괴물
독/에스퍼
103/93/67/74
정상파/에스퍼/-/100/15/무작위 수의 배를 가지는 정상파를 상대에게 쏘아 공격한다. (power is randomized, like the move 'magnitude')
묽은염산/독/70/95/20/상대에게 묽은 염산 용액을 뿌려 공격한다. (50% chance to give the opponent the 'poison' status)
지진/땅/100/100/10/땅을 뒤흔드는 지진을 일으켜 공격한다.
증류수/물/20/-/15/필드에 나와있는 모든 포켓몬의 모든 상태이상을 제거한다.

4. 입시의 악마
노말
71/82/64/112
파괴광선/노말/150/90/5/강력한 빔으로 상대를 공격한다. 다음 턴에는 움직일 수 없다. (cannot move next turn)
불합격/악/80/100/15/상대에게 큰 정신적 충격을 주어 공격한다.
스트레스/악/-/100/10/상대에게 극심한 스트레스를 가해 혼란 상태에 빠트린다. (gives the opponent the 'confused' status)
눈물/물/70/95/20/입시에 실패한 상대는 눈물을 흘리게 된다.
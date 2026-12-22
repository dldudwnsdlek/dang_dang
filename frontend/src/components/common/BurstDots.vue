<script setup>
// ConfettiButton·LikeButton: 저장하거나 좋아요를 누른 자리 둘레로 조각을 한 번만 흩뿌린다.
// 장식이라 화면 낭독기에서 빼고, 모션 감소 설정에서는 보이지 않는다.
const props = defineProps({ confetti: Boolean })
const pieces = Array.from({ length: props.confetti ? 12 : 8 }, (_, n) => {
  const angle = (n * 2 * Math.PI) / (props.confetti ? 12 : 8)
  const reach = props.confetti ? 30 + (n % 3) * 9 : 16
  return {
    '--x': Math.round(Math.cos(angle) * reach * (props.confetti ? 1.6 : 1)) + 'px',
    '--y': Math.round(Math.sin(angle) * reach) + 'px',
    '--turn': (n % 2 ? 160 : -200) + n * 20 + 'deg',
  }
})
</script>
<template>
  <span class="burst" :class="{ confetti }" aria-hidden="true">
    <i v-for="(style, n) in pieces" :key="n" :style="style"></i>
  </span>
</template>
<style scoped>
.burst {
  position: absolute;
  inset: 50% auto auto 50%;
  pointer-events: none;
}
.burst i {
  position: absolute;
  width: 5px;
  height: 5px;
  margin: -2.5px;
  border-radius: 50%;
  background: var(--heart);
  opacity: 0;
}
.confetti i {
  width: 5px;
  height: 9px;
  border-radius: 2px;
  background: var(--tile-attraction-ink);
}
.confetti i:nth-child(3n + 1) {
  background: var(--tile-restaurant-ink);
}
.confetti i:nth-child(3n + 2) {
  background: var(--fg);
}
@media (prefers-reduced-motion: no-preference) {
  .burst i {
    animation: burst var(--dur-4) var(--ease-out);
  }
  .confetti i {
    animation-name: confetti;
  }
}
/* 바깥에 잠시 머문 뒤 작아지며 사라진다. */
@keyframes burst {
  from {
    opacity: 1;
    transform: translate(calc(var(--x) * 0.5), calc(var(--y) * 0.5));
  }
  50% {
    opacity: 1;
    transform: translate(var(--x), var(--y));
  }
  to {
    opacity: 0;
    transform: translate(var(--x), var(--y)) scale(0.2);
  }
}
/* 위로 퍼진 뒤 살짝 떨어진다. */
@keyframes confetti {
  from {
    opacity: 1;
    transform: translate(0, 0);
  }
  60% {
    opacity: 1;
    transform: translate(var(--x), calc(var(--y) - 8px)) rotate(var(--turn));
  }
  to {
    opacity: 0;
    transform: translate(calc(var(--x) * 1.1), calc(var(--y) + 14px)) rotate(var(--turn));
  }
}
</style>

const preview = document.querySelector('#preview');
const full = document.querySelector('#full');
const caption = document.querySelector('figcaption');

for (const choice of document.querySelectorAll('.choices a')) {
  choice.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (choice.hasAttribute('aria-current')) return;
    document.querySelector('.choices [aria-current]').removeAttribute('aria-current');
    choice.setAttribute('aria-current', 'true');
    preview.src = choice.href;
    preview.alt = choice.textContent + ' in the Down Under Music dashboard';
    full.href = choice.href;
    caption.textContent = choice.dataset.description;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      preview.animate(
        [
          { opacity: 0.5, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        230,
      );
    }
  });
}

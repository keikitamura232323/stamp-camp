// 通信に失敗したときの表示（docs/prep/01「通信に失敗したとき」）
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="load-error" role="alert">
      <p>通信に失敗しました。もう一度お試しください</p>
      <button type="button" className="button" onClick={onRetry}>
        もう一度読み込む
      </button>
    </div>
  );
}

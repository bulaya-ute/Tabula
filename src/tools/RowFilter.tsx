import { useState } from 'react';
import { DataPreview } from '../components/DataPreview';
import { DropZone } from '../components/DropZone';
import { FormatSelector } from '../components/FormatSelector';
import { StepCard } from '../components/StepCard';
import { useToast } from '../context/ToastContext';
import { download, readFile, stemName } from '../lib/utils';
import type { CellValue, FileData, OutputFormat } from '../types';

type ColType = 'text' | 'number';
type MatchMode = 'and' | 'or';
type FilterMode = 'keep' | 'exclude';

type TextOp = 'contains' | 'not contains' | 'equals' | 'not equals' | 'starts with' | 'ends with' | 'is blank' | 'is not blank';
type NumOp  = '=' | '≠' | '>' | '>=' | '<' | '<=' | 'is blank' | 'is not blank';
type Operator = TextOp | NumOp;

const TEXT_OPS: { value: TextOp; label: string }[] = [
  { value: 'contains',     label: 'contains' },
  { value: 'not contains', label: 'does not contain' },
  { value: 'equals',       label: 'equals' },
  { value: 'not equals',   label: 'does not equal' },
  { value: 'starts with',  label: 'starts with' },
  { value: 'ends with',    label: 'ends with' },
  { value: 'is blank',     label: 'is blank' },
  { value: 'is not blank', label: 'is not blank' },
];

const NUM_OPS: { value: NumOp; label: string }[] = [
  { value: '=',           label: '= equals' },
  { value: '≠',           label: '≠ not equals' },
  { value: '>',           label: '> greater than' },
  { value: '>=',          label: '≥ greater than or equal' },
  { value: '<',           label: '< less than' },
  { value: '<=',          label: '≤ less than or equal' },
  { value: 'is blank',    label: 'is blank' },
  { value: 'is not blank',label: 'is not blank' },
];

const NO_VALUE_OPS = new Set<Operator>(['is blank', 'is not blank']);

interface Condition {
  id:       string;
  column:   string;
  operator: Operator;
  value:    string;
}

function detectColTypes(file: FileData): Map<string, ColType> {
  const map = new Map<string, ColType>();
  for (let ci = 0; ci < file.headers.length; ci++) {
    let numeric = 0, nonBlank = 0;
    for (const row of file.rows) {
      const v = row[ci];
      if (v === null || v === '') continue;
      nonBlank++;
      if (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !isNaN(Number(v)))) numeric++;
    }
    map.set(file.headers[ci], nonBlank > 0 && numeric / nonBlank >= 0.8 ? 'number' : 'text');
  }
  return map;
}

function defaultOp(type: ColType): Operator {
  return type === 'number' ? '=' : 'contains';
}

function makeId() {
  return Math.random().toString(36).slice(2, 8);
}

function matchCondition(row: CellValue[], headers: string[], colTypes: Map<string, ColType>, cond: Condition): boolean {
  const idx = headers.indexOf(cond.column);
  const raw = row[idx];
  const str = String(raw ?? '').trim();
  const blank = str === '' || raw === null;

  if (cond.operator === 'is blank')     return blank;
  if (cond.operator === 'is not blank') return !blank;

  if (colTypes.get(cond.column) === 'number') {
    const cell = parseFloat(str);
    const cval = parseFloat(cond.value);
    if (isNaN(cell)) return false;
    if (isNaN(cval)) return false;
    switch (cond.operator as NumOp) {
      case '=':  return cell === cval;
      case '≠':  return cell !== cval;
      case '>':  return cell > cval;
      case '>=': return cell >= cval;
      case '<':  return cell < cval;
      case '<=': return cell <= cval;
    }
  }

  const a = str.toLowerCase();
  const b = cond.value.toLowerCase();
  switch (cond.operator as TextOp) {
    case 'contains':     return a.includes(b);
    case 'not contains': return !a.includes(b);
    case 'equals':       return a === b;
    case 'not equals':   return a !== b;
    case 'starts with':  return a.startsWith(b);
    case 'ends with':    return a.endsWith(b);
  }
  return false;
}

function rowMatches(row: CellValue[], headers: string[], colTypes: Map<string, ColType>, conditions: Condition[], mode: MatchMode): boolean {
  if (conditions.length === 0) return false;
  if (mode === 'and') return conditions.every(c => matchCondition(row, headers, colTypes, c));
  return conditions.some(c => matchCondition(row, headers, colTypes, c));
}

export function RowFilter() {
  const { addToast } = useToast();

  const [file, setFile]           = useState<FileData | null>(null);
  const [colTypes, setColTypes]   = useState<Map<string, ColType>>(new Map());
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [matchMode, setMatchMode] = useState<MatchMode>('and');
  const [filterMode, setFilterMode] = useState<FilterMode>('keep');
  const [result, setResult]       = useState<{ rows: CellValue[][]; matched: number } | null>(null);
  const [format, setFormat]       = useState<OutputFormat>('xlsx');

  async function handleFile(f: File) {
    try {
      const data = await readFile(f);
      const types = detectColTypes(data);
      setFile(data);
      setColTypes(types);
      setResult(null);
      setConditions([{ id: makeId(), column: data.headers[0], operator: defaultOp(types.get(data.headers[0]) ?? 'text'), value: '' }]);
      addToast(`Loaded ${data.rowCount} rows`, 'success');
    } catch { addToast('Failed to read file', 'error'); }
  }

  function addCondition() {
    if (!file) return;
    const col = file.headers[0];
    setConditions(prev => [...prev, { id: makeId(), column: col, operator: defaultOp(colTypes.get(col) ?? 'text'), value: '' }]);
    setResult(null);
  }

  function updateCondition(id: string, patch: Partial<Condition>) {
    setConditions(prev => prev.map(c => {
      if (c.id !== id) return c;
      const updated = { ...c, ...patch };
      if (patch.column) {
        updated.operator = defaultOp(colTypes.get(patch.column) ?? 'text');
        updated.value = '';
      }
      return updated;
    }));
    setResult(null);
  }

  function removeCondition(id: string) {
    setConditions(prev => prev.filter(c => c.id !== id));
    setResult(null);
  }

  function handleRun() {
    if (!file) return;
    if (conditions.length === 0) { addToast('Add at least one condition', 'warning'); return; }

    const matched = file.rows.filter(row => rowMatches(row, file.headers, colTypes, conditions, matchMode));
    const kept    = filterMode === 'keep' ? matched : file.rows.filter(row => !rowMatches(row, file.headers, colTypes, conditions, matchMode));

    setResult({ rows: kept, matched: matched.length });
    addToast(`${kept.length} rows in output`, 'success');
  }

  function handleDownload() {
    if (!result || !file) return;
    const ext = format === 'xlsx' ? '.xlsx' : '.csv';
    download([file.headers as CellValue[], ...result.rows], `${stemName(file.file)}_filtered${ext}`, format);
    addToast(`Downloaded ${result.rows.length} rows`, 'success');
  }

  const INPUT  = 'text-xs px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500';
  const SELECT = `${INPUT} cursor-pointer`;
  const BTN    = 'px-5 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 transition-colors';

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">Row Filter</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Keep or exclude rows matching one or more conditions.</p>
      </div>

      <StepCard step={1} title="Upload file">
        {file ? (
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 rounded-xl px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-800 dark:text-white">{file.file.name}</p>
              <p className="text-xs text-slate-500 mt-0.5">{file.rowCount} rows · {file.headers.length} columns</p>
            </div>
            <button onClick={() => { setFile(null); setResult(null); setConditions([]); }} className="text-xs text-red-500">Remove</button>
          </div>
        ) : <DropZone onFile={handleFile} />}
      </StepCard>

      <StepCard step={2} title="Define conditions" visible={!!file}>
        <div className="space-y-3">
          {/* Keep / Exclude toggle */}
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Action</span>
            {(['keep', 'exclude'] as FilterMode[]).map(m => (
              <label key={m} className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" checked={filterMode === m} onChange={() => { setFilterMode(m); setResult(null); }} className="w-3.5 h-3.5 accent-emerald-600" />
                <span className="text-sm text-slate-700 dark:text-slate-300 capitalize">{m === 'keep' ? 'Keep matching rows' : 'Exclude matching rows'}</span>
              </label>
            ))}
          </div>

          {/* Conditions */}
          <div className="space-y-2">
            {conditions.map((cond, i) => {
              const type = colTypes.get(cond.column) ?? 'text';
              const ops  = type === 'number' ? NUM_OPS : TEXT_OPS;
              const needsValue = !NO_VALUE_OPS.has(cond.operator);
              return (
                <div key={cond.id} className="flex items-center gap-2 flex-wrap bg-slate-50 dark:bg-slate-800 rounded-xl px-3 py-2.5">
                  {conditions.length > 1 && (
                    <span className="text-xs text-slate-400 w-6 shrink-0 text-right">
                      {i === 0 ? '' : matchMode.toUpperCase()}
                    </span>
                  )}
                  {/* Column */}
                  <select value={cond.column} onChange={e => updateCondition(cond.id, { column: e.target.value })} className={SELECT}>
                    {file?.headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                  {/* Operator */}
                  <select value={cond.operator} onChange={e => updateCondition(cond.id, { operator: e.target.value as Operator })} className={SELECT}>
                    {ops.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  {/* Value */}
                  {needsValue && (
                    <input
                      value={cond.value}
                      onChange={e => updateCondition(cond.id, { value: e.target.value })}
                      placeholder={type === 'number' ? '0' : 'value…'}
                      className={`w-36 ${INPUT}`}
                    />
                  )}
                  <button onClick={() => removeCondition(cond.id)} className="ml-auto text-slate-400 hover:text-red-500 text-base leading-none px-1 transition-colors">×</button>
                </div>
              );
            })}
          </div>

          {/* AND / OR + Add condition */}
          <div className="flex items-center gap-4 flex-wrap">
            {conditions.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Match</span>
                {(['and', 'or'] as MatchMode[]).map(m => (
                  <label key={m} className="flex items-center gap-1 cursor-pointer">
                    <input type="radio" checked={matchMode === m} onChange={() => { setMatchMode(m); setResult(null); }} className="w-3 h-3 accent-emerald-600" />
                    <span className="text-xs text-slate-700 dark:text-slate-300 uppercase font-semibold">{m}</span>
                  </label>
                ))}
                <span className="text-xs text-slate-500">conditions</span>
              </div>
            )}
            <button onClick={addCondition} className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline">+ Add condition</button>
          </div>

          <button onClick={handleRun} className={BTN}>Run filter</button>
        </div>
      </StepCard>

      <StepCard step={3} title="Results" visible={!!result}>
        {result && file && (
          <div className="space-y-4">
            <div className="flex gap-4 flex-wrap">
              <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-xl px-5 py-3 text-center">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{result.rows.length}</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-500 font-medium mt-0.5">Rows in output</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl px-5 py-3 text-center">
                <p className="text-2xl font-bold text-slate-700 dark:text-slate-300">{file.rowCount - result.rows.length}</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Rows removed</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 rounded-xl px-5 py-3 text-center">
                <p className="text-2xl font-bold text-slate-700 dark:text-slate-300">{result.matched}</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Rows matched</p>
              </div>
            </div>
            <DataPreview headers={file.headers} rows={result.rows} />
            <div className="flex items-center gap-4 flex-wrap">
              <FormatSelector value={format} onChange={setFormat} />
              <button onClick={handleDownload} className={BTN}>Download</button>
            </div>
          </div>
        )}
      </StepCard>
    </div>
  );
}

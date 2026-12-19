import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StatusBar, Alert, Animated, PanResponder, useWindowDimensions, BackHandler, ToastAndroid, Platform } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Activity, Dumbbell, House, ListChecks, UserRound, Plus, Check, ArrowLeft, Sparkles, FileText, Flame, CalendarDays } from 'lucide-react-native';
import exercises from './assets/exercicios.json';
import { supabase } from './lib/supabase';
import { parseWorkoutText } from './lib/workoutImporter';

const C={bg:'#14151D',panel:'#1B1D27',card:'#20222D',raised:'#282B38',border:'#303341',purple:'#7549FF',lav:'#C2B4FF',white:'#F5F5FA',muted:'#A1A4B2',disabled:'#686C7B',green:'#40D6A0'};
type Ex={id:string;nome:string;grupo_muscular:string;subgrupo:string|null};
type WorkoutExercise={exerciseId:string;name:string;sets:number|null;reps:string|null;restSeconds?:number;notes?:string;durationSeconds?:string|null;distanceMeters?:string|null;method?:string|null};
type WorkoutDay={label:string;title:string;exercises:WorkoutExercise[];identifier?:string;weekday?:string|null};
type Workout={name:string;items:string[];days?:WorkoutDay[]};
type LoggedSet={setNumber:number;weight:string;reps:string;done:boolean};
type SessionExercise=Omit<WorkoutExercise,'sets'>&{plannedSets:number|null;sets:LoggedSet[]};
type Session={start:number;name:string;dayLabel:string;exercises:SessionExercise[];activeExerciseIndex:number};
type HistoryEntry={id:string;name:string;dayLabel:string;startedAt:number;finishedAt:number;durationSeconds:number;exercises:SessionExercise[]};
type Profile={name:string;age:string;height:string;weight:string;weeklyTrainings:string};
const library=exercises as Ex[];
const groups=['Todos',...Array.from(new Set(library.map(x=>x.grupo_muscular)))];
const MAIN_TABS=[['Início',House],['Minhas fichas',ListChecks],['Criar treino',Plus],['Exercícios',Dumbbell],['Perfil',UserRound]] as const;
const restoreSession=(raw:any):Session|null=>{
 if(!raw||typeof raw.start!=='number'||typeof raw.name!=='string')return null;
 if(Array.isArray(raw.exercises))return {...raw,dayLabel:raw.dayLabel||'Treino',activeExerciseIndex:Number(raw.activeExerciseIndex)||0};
 if(Array.isArray(raw.sets))return {start:raw.start,name:raw.name,dayLabel:'Treino',activeExerciseIndex:0,exercises:raw.sets.map((set:any)=>({exerciseId:String(set.exercise||''),name:String(set.exercise||'Exercício'),plannedSets:1,sets:[{setNumber:1,weight:String(set.weight||''),reps:String(set.reps||''),done:Boolean(set.done)}],reps:null}))};
 return null;
};
function PulsoApp(){
 const insets=useSafeAreaInsets();
 const {width:screenWidth}=useWindowDimensions();
 const [tab,T]=useState('Início'),[q,Q]=useState(''),[group,G]=useState('Todos'),[workouts,W]=useState<Workout[]>([]),[session,S]=useState<Session|null>(null),[elapsed,E]=useState(0),[name,N]=useState('Treino novo'),[picked,P]=useState<string[]>([]),[profile,SetProfile]=useState<Profile>({name:'',age:'',height:'',weight:'',weeklyTrainings:'3'}),[completedDates,SetCompletedDates]=useState<string[]>([]),[history,SetHistory]=useState<HistoryEntry[]>([]),[summary,SetSummary]=useState<HistoryEntry|null>(null);
 const [aiPrompt,AI]=useState(''),[aiLoading,AILoading]=useState(false),[aiError,AIError]=useState(''),[aiDraft,AIDraft]=useState<Ex[]>([]);
 const [importPrompt,ImportPrompt]=useState(''),[importName,ImportName]=useState('Ficha importada'),[importDraft,ImportDraft]=useState<WorkoutDay[]>([]),[importError,ImportError]=useState(''),[importWarning,ImportWarning]=useState('');
 const [authUser,AuthUser]=useState<{id:string;email?:string} | null>(null),[email,Email]=useState(''),[password,Password]=useState(''),[authMode,AuthMode]=useState<'login'|'signup'>('login'),[authLoading,AuthLoading]=useState(false),[authMessage,AuthMessage]=useState('');
 const [pageHistory,setPageHistory]=useState(['Início']),[lastBack,setLastBack]=useState(0),[storageReady,setStorageReady]=useState(false);
 const [selectionWorkout,SetSelectionWorkout]=useState<number|null>(null),[selectionDay,SetSelectionDay]=useState<number|null>(null);
 const [isFinalizing,SetIsFinalizing]=useState(false);
 const [slideX]=useState(()=>new Animated.Value(0));
 const tabIndex=MAIN_TABS.findIndex(([label])=>label===tab);
 const goTo=useCallback((next:string)=>{if(next===tab)return;setPageHistory([...pageHistory,tab].slice(-20));T(next)},[tab,pageHistory]);
 const goBack=useCallback(()=>{
  if(pageHistory.length>1){const previous=pageHistory.slice(0,-1);setPageHistory(previous);T(previous[previous.length-1]);return}
  if(tab!=='Início'){T('Início');setPageHistory(['Início']);return}
  if(Platform.OS==='android'){
   const now=Date.now();
   if(now-lastBack<2000){BackHandler.exitApp();return}
   setLastBack(now);ToastAndroid.show('Pressione voltar novamente para sair',ToastAndroid.SHORT);
  }
 },[tab,pageHistory,lastBack]);
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{goBack();return true});return()=>sub.remove()},[goBack]);
 const navigate=useCallback((next:string,direction:number)=>{
  if(next===tab)return;
  Animated.timing(slideX,{toValue:direction*screenWidth*.28,duration:130,useNativeDriver:true}).start(()=>{
   goTo(next);slideX.setValue(-direction*screenWidth*.28);
   Animated.spring(slideX,{toValue:0,speed:20,bounciness:3,useNativeDriver:true}).start();
  });
 },[slideX,screenWidth,tab,goTo]);
 const swipeResponder=React.useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponder:(_,g)=>tabIndex>=0&&Math.abs(g.dx)>42&&Math.abs(g.dx)>Math.abs(g.dy)*1.25,
  onPanResponderMove:(_,g)=>slideX.setValue(Math.max(-screenWidth*.35,Math.min(screenWidth*.35,g.dx*.45))),
  onPanResponderRelease:(_,g)=>{
   const nextIndex=tabIndex+(g.dx<0?1:-1);
   if(Math.abs(g.dx)>70&&nextIndex>=0&&nextIndex<MAIN_TABS.length){navigate(MAIN_TABS[nextIndex][0],g.dx<0?-1:1);}
   else Animated.spring(slideX,{toValue:0,speed:22,bounciness:4,useNativeDriver:true}).start();
  },
  onPanResponderTerminate:()=>Animated.spring(slideX,{toValue:0,speed:22,bounciness:4,useNativeDriver:true}).start(),
 }),[tabIndex,screenWidth,slideX,navigate]);
 useEffect(()=>{AsyncStorage.getItem('pulso:v1').then(v=>{if(v){const x=JSON.parse(v);W(x.workouts||[]);S(restoreSession(x.session));SetHistory(x.history||[]);SetProfile(x.profile||{name:'',age:'',height:'',weight:'',weeklyTrainings:'3'});SetCompletedDates(x.completedDates||[])}setStorageReady(true)}).catch(()=>setStorageReady(true))},[]);
 useEffect(()=>{if(!storageReady)return;AsyncStorage.setItem('pulso:v1',JSON.stringify({workouts,session,history,profile,completedDates})).catch(()=>{})},[workouts,session,history,profile,completedDates,storageReady]);
 useEffect(()=>{
  if(!supabase)return;
  supabase.auth.getSession().then(({data})=>AuthUser(data.session?.user?{id:data.session.user.id,email:data.session.user.email}:null));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>AuthUser(session?.user?{id:session.user.id,email:session.user.email}:null));
  return()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{if(!session)return;const tick=()=>E(Math.floor((Date.now()-session.start)/1000));tick();const id=setInterval(tick,1000);return()=>clearInterval(id)},[session]);
 const fmt=(n:number)=>[Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
 const workoutDays=useCallback((w:Workout):WorkoutDay[]=>w.days?.length?w.days:[{label:'Treino A',identifier:'A',title:'Ficha completa',exercises:w.items.map(id=>{const exercise=library.find(item=>item.id===id);return {exerciseId:id,name:exercise?.nome||id,sets:3,reps:null}})}],[ ]);
 const startWorkout=useCallback((w:Workout,dayIndex=0)=>{const day=workoutDays(w)[dayIndex];if(!day)return;const exercises:SessionExercise[]=day.exercises.map(exercise=>({ ...exercise,plannedSets:exercise.sets,sets:Array.from({length:Math.max(0,exercise.sets||0)},(_,index)=>({setNumber:index+1,weight:'',reps:'',done:false}))}));SetIsFinalizing(false);S({start:Date.now(),name:w.name,dayLabel:day.label,exercises,activeExerciseIndex:0});SetSummary(null);goTo('Treino')},[goTo,workoutDays]);
 const startOrChoose=useCallback((w:Workout)=>{const days=workoutDays(w);if(workouts.length===1&&days.length===1){startWorkout(w,0);return}SetSelectionWorkout(workouts.findIndex(item=>item===w));SetSelectionDay(days.length===1?0:null);goTo('Escolher treino')},[goTo,startWorkout,workoutDays,workouts]);
 const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const matchExercise=useCallback((name:string)=>{
  const wanted=normalize(name);
  const aliases:[RegExp,string][]=[[/prancha\s+abdominal/,'prancha isometrica frontal nos antebracos'],[/crucifixo.*peck deck/,'voador peck deck tradicional']];
  const alias=aliases.find(([pattern])=>pattern.test(wanted));
  if(alias){const aliasMatch=library.find(e=>normalize(e.nome).includes(alias[1]));if(aliasMatch)return aliasMatch;}
  const exact=library.find(e=>normalize(e.nome)===wanted);
  if(exact)return exact;
  const wantedTokens=new Set(wanted.split(' ').filter(token=>token.length>2));
  let best:Ex|undefined;let bestScore=0;
  for(const exercise of library){
   const candidateTokens=normalize(exercise.nome).split(' ').filter(token=>token.length>2);
   const overlap=candidateTokens.filter(token=>wantedTokens.has(token)).length;
   const score=overlap/Math.max(1,Math.min(candidateTokens.length,wantedTokens.size));
   if(score>bestScore){bestScore=score;best=exercise;}
  }
  return bestScore>=0.5?best:undefined;
 },[]);
 const parseImportedWorkout=useCallback(()=>{
  ImportError('');ImportWarning('');ImportDraft([]);
  if(!importPrompt.trim()){ImportError('Cole o texto completo da ficha para importar.');return;}
  const parsed=parseWorkoutText(importPrompt);
  if(!parsed.days.length){ImportError('Não encontrei exercícios no texto. Use linhas como “1. Supino reto com barra – 3x8–12”.');return;}
  const days:WorkoutDay[]=parsed.days.map(day=>({label:day.label,identifier:day.identifier,weekday:day.weekday,title:day.title,exercises:day.exercises.map(exercise=>{const matched=matchExercise(exercise.name);return {exerciseId:matched?.id||'',name:matched?.nome||exercise.name,sets:exercise.sets,reps:exercise.reps,durationSeconds:exercise.durationSeconds,distanceMeters:exercise.distanceMeters,method:exercise.method}})}));
  ImportDraft(days);
  if(parsed.warnings.length)ImportWarning(parsed.warnings.join(' '));
 },[importPrompt,matchExercise]);
 const saveImportedWorkout=useCallback(()=>{
  if(importDraft.some(day=>day.exercises.some(exercise=>!exercise.exerciseId))){ImportError('Associe ou remova os exercícios destacados antes de salvar a ficha.');return;}
  const valid=importDraft.flatMap(day=>day.exercises.filter(exercise=>exercise.exerciseId));
  if(!valid.length){ImportError('Nenhum exercício da ficha foi encontrado no catálogo.');return;}
  W(current=>[...current,{name:importName.trim()||'Ficha importada',items:valid.map(exercise=>exercise.exerciseId),days:importDraft.map(day=>({...day,exercises:day.exercises.filter(exercise=>exercise.exerciseId)})).filter(day=>day.exercises.length)}]);
  ImportPrompt('');ImportDraft([]);goTo('Minhas fichas');Alert.alert('Ficha importada','Os dias, séries e repetições foram organizados em Minhas fichas.');
 },[importDraft,importName,goTo]);
 const dateKey=(date:Date)=>{const y=date.getFullYear();const m=String(date.getMonth()+1).padStart(2,'0');const d=String(date.getDate()).padStart(2,'0');return `${y}-${m}-${d}`};
 const currentStreak=useMemo(()=>{let count=0;const cursor=new Date();cursor.setHours(12,0,0,0);if(!completedDates.includes(dateKey(cursor)))cursor.setDate(cursor.getDate()-1);while(completedDates.includes(dateKey(cursor))){count++;cursor.setDate(cursor.getDate()-1)}return count},[completedDates]);
 const weekDays=useMemo(()=>{const today=new Date();today.setHours(12,0,0,0);const monday=new Date(today);const day=today.getDay();monday.setDate(today.getDate()-(day===0?6:day-1));return Array.from({length:7},(_,index)=>{const date=new Date(monday);date.setDate(monday.getDate()+index);return {date,key:dateKey(date),label:['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][index]}})},[]);
 const totalSessionSets=session?.exercises.reduce((total,exercise)=>total+exercise.sets.length,0)||0;
 const completedSessionSets=session?.exercises.reduce((total,exercise)=>total+exercise.sets.filter(set=>set.done).length,0)||0;
 const allSeriesComplete=Boolean(session&&totalSessionSets>0&&completedSessionSets===totalSessionSets&&session.exercises.every(exercise=>exercise.sets.length>0));
 const updateSessionSet=useCallback((exerciseIndex:number,setIndex:number,patch:Partial<LoggedSet>)=>{S(current=>{if(!current)return current;return {...current,exercises:current.exercises.map((exercise,index)=>index===exerciseIndex?{...exercise,sets:exercise.sets.map((set,position)=>position===setIndex?{...set,...patch}:set)}:exercise)}})},[]);
 const addSessionSet=useCallback((exerciseIndex:number)=>{S(current=>{if(!current)return current;return {...current,exercises:current.exercises.map((exercise,index)=>index===exerciseIndex?{...exercise,sets:[...exercise.sets,{setNumber:exercise.sets.length+1,weight:'',reps:'',done:false}]}:exercise)}})},[]);
 const toggleSessionSet=useCallback((exerciseIndex:number,setIndex:number)=>{S(current=>{if(!current)return current;const exercises=current.exercises.map((exercise,index)=>index===exerciseIndex?{...exercise,sets:exercise.sets.map((set,position)=>position===setIndex?{...set,done:!set.done}:set)}:exercise);const updated=exercises[exerciseIndex];let active=current.activeExerciseIndex;if(updated.sets.length>0&&updated.sets.every(set=>set.done)&&exerciseIndex===active){const next=exercises.findIndex((exercise,index)=>index>exerciseIndex&&exercise.sets.some(set=>!set.done));if(next>=0)active=next}return {...current,exercises,activeExerciseIndex:active}})},[]);
 const completeSession=useCallback(()=>{if(!session||!allSeriesComplete||isFinalizing)return;SetIsFinalizing(true);const finishedAt=Date.now();const entry:HistoryEntry={id:`${finishedAt}-${Math.random().toString(36).slice(2)}`,name:session.name,dayLabel:session.dayLabel,startedAt:session.start,finishedAt,durationSeconds:Math.max(0,Math.floor((finishedAt-session.start)/1000)),exercises:session.exercises};SetHistory(current=>[entry,...current]);SetSummary(entry);const today=dateKey(new Date(finishedAt));SetCompletedDates(current=>current.includes(today)?current:[...current,today]);S(null);goTo('Resumo do treino')},[allSeriesComplete,goTo,isFinalizing,session]);
 useEffect(()=>{if(!allSeriesComplete)return;const timer=setTimeout(()=>completeSession(),0);return()=>clearTimeout(timer)},[allSeriesComplete,completeSession]);
 const generateAiWorkout=useCallback(async()=>{
  AIError('');
  if(!supabase){AIError('A conexão com o Supabase ainda não foi configurada neste build.');return}
  if(!aiPrompt.trim()){AIError('Descreva o treino que você quer gerar.');return}
  AILoading(true);
  try{
   const {data:{session:authSession},error:sessionError}=await supabase.auth.getSession();
   if(sessionError)throw sessionError;
   if(!authSession)throw new Error('Entre na sua conta para usar a geração por IA.');
   const {data,error}=await supabase.functions.invoke('generate-workout',{body:{prompt:aiPrompt}});
   if(error)throw error;
   const exercisesFromApi=Array.isArray(data?.exercises)?data.exercises.map((exercise:any)=>({id:String(exercise.id),nome:exercise.nome||exercise.name,grupo_muscular:exercise.grupo_muscular||exercise.muscle_group,subgrupo:exercise.subgrupo??exercise.subgroup??null})):[];
   if(!exercisesFromApi.length)throw new Error('A IA não retornou exercícios válidos da biblioteca.');
   AIDraft(exercisesFromApi);N(data.name||'Ficha sugerida pela IA');
  }catch(error){AIError(error instanceof Error?error.message:'Falha de conexão ao gerar a sugestão.')}
  finally{AILoading(false)}
 },[aiPrompt]);
 const authenticate=useCallback(async()=>{
  AuthMessage('');
  if(!supabase){AuthMessage('A conexão com o Supabase ainda não está configurada.');return}
  if(!email.trim()||password.length<8){AuthMessage('Informe um e-mail válido e uma senha com pelo menos 8 caracteres.');return}
  AuthLoading(true);
  try{
   if(authMode==='signup'){
    const {data,error}=await supabase.auth.signUp({email:email.trim(),password});
    if(error)throw error;
    if(data.session&&data.user){
     const {error:profileError}=await supabase.from('profiles').upsert({id:data.user.id},{onConflict:'id'});
     if(profileError)throw profileError;
     AuthMessage('Conta criada e conectada.');
    }else AuthMessage('Conta criada. Confirme seu e-mail para entrar.');
   }else{
    const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(error)throw error;
    if(data.user)await supabase.from('profiles').upsert({id:data.user.id},{onConflict:'id'});
    AuthMessage('Login realizado.');
   }
  }catch(error){AuthMessage(error instanceof Error?error.message:'Não foi possível autenticar agora.')}
  finally{AuthLoading(false)}
 },[authMode,email,password]);
 const filtered=useMemo(()=>library.filter(x=>(group==='Todos'||x.grupo_muscular===group)&&x.nome.toLowerCase().includes(q.toLowerCase())),[q,group]);
 const text=(s:string,style:any={})=><Text style={{color:C.white,...style}}>{s}</Text>;
 const btn=(s:string,f:()=>void,alt=false)=><Pressable onPress={f} style={{backgroundColor:alt?C.raised:C.purple,borderRadius:15,padding:15,alignItems:'center',marginVertical:6,borderWidth:1,borderColor:C.border}}>{text(s,{fontWeight:'700'})}</Pressable>;
 const box=(content:any)=><View style={{backgroundColor:C.card,borderRadius:19,padding:15,marginBottom:11,borderColor:C.border,borderWidth:1}}>{content}</View>;
 const input=(v:string,set:(s:string)=>void,hint:string,secure=false)=><TextInput value={v} onChangeText={set} placeholder={hint} placeholderTextColor={C.disabled} secureTextEntry={secure} style={{color:C.white,backgroundColor:C.panel,borderColor:C.border,borderWidth:1,borderRadius:13,padding:14,marginVertical:6}}/>;
 const heading=(s:string,sub='')=><View style={{marginBottom:16}}>{text(s,{fontSize:28,fontWeight:'800',letterSpacing:-.5})}{sub?text(sub,{color:C.muted,marginTop:4}):null}</View>;
 const exerciseRow=(e:Ex,selectable:boolean)=>{const row=<><View style={{flex:1}}>{text(e.nome,{fontWeight:'600'})}{text(e.grupo_muscular+' · '+(e.subgrupo||''),{fontSize:12,color:C.muted,marginTop:4})}</View>{selectable&&text(picked.includes(e.id)?'✓':'+',{color:C.lav,fontSize:20})}</>;return selectable?<Pressable key={e.id} accessibilityRole="checkbox" accessibilityState={{checked:picked.includes(e.id)}} onPress={()=>P(a=>a.includes(e.id)?a.filter(x=>x!==e.id):[...a,e.id])} style={{paddingVertical:12,borderBottomWidth:1,borderBottomColor:C.border,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>{row}</Pressable>:<View key={e.id} style={{paddingVertical:12,borderBottomWidth:1,borderBottomColor:C.border,flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>{row}</View>};
 const list=filtered.map(e=>exerciseRow(e,tab==='Selecionar'));
 const prescriptionLabel=(exercise:WorkoutExercise)=>exercise.method||exercise.durationSeconds?`${exercise.sets??'—'} séries · ${exercise.method||exercise.durationSeconds+' s'}`:`${exercise.sets??'—'} séries · ${exercise.reps||'repetições não informadas'}`;
 const calendarCard=box(<><View style={{flexDirection:'row',alignItems:'center',marginBottom:10}}><CalendarDays color={C.lav} size={20}/>{text('Semana de treino',{fontWeight:'700',fontSize:17,marginLeft:8})}</View><View style={{flexDirection:'row',justifyContent:'space-between'}}>{weekDays.map(day=><View key={day.key} style={{alignItems:'center',flex:1}}>{text(day.label,{fontSize:11,color:C.muted,marginBottom:6})}<View style={{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:completedDates.includes(day.key)?C.purple:C.raised}}>{text(completedDates.includes(day.key)?'✓':day.date.getDate().toString(),{fontSize:11,fontWeight:'700'})}</View></View>)}</View><Text style={{color:C.muted,fontSize:12,marginTop:10}}>Os dias são marcados ao finalizar um treino.</Text></>);
 const profileCard=box(<>{text('Dados pessoais',{fontSize:18,fontWeight:'700'})}{input(profile.name,value=>SetProfile(current=>({...current,name:value})),'Nome')}{input(profile.age,value=>SetProfile(current=>({...current,age:value})),'Idade')}{input(profile.height,value=>SetProfile(current=>({...current,height:value})),'Altura em cm')}{input(profile.weight,value=>SetProfile(current=>({...current,weight:value})),'Peso em kg')}{input(profile.weeklyTrainings,value=>SetProfile(current=>({...current,weeklyTrainings:value})),'Treinos por semana')}{text('Essas informações ficam salvas neste aparelho e podem orientar suas próximas fichas.',{color:C.muted,fontSize:12,lineHeight:18})}</>);
 const accountCard=authUser?box(<>{text('Conta conectada',{fontWeight:'700',fontSize:17})}{text(authUser.email||'',{color:C.muted,marginVertical:8})}{btn('Sair da conta',()=>{void supabase?.auth.signOut()},true)}</>):box(<>{text(authMode==='login'?'Entrar na conta':'Criar conta',{fontWeight:'700',fontSize:17})}{input(email,Email,'E-mail')}{input(password,Password,'Senha',true)}{authMessage?text(authMessage,{color:C.lav,marginVertical:6}):null}{btn(authLoading?'Aguarde…':authMode==='login'?'Entrar':'Criar conta',()=>{void authenticate()},authLoading)}<Pressable onPress={()=>{AuthMode(authMode==='login'?'signup':'login');AuthMessage('')}} style={{paddingVertical:10,alignItems:'center'}}>{text(authMode==='login'?'Ainda não tem conta? Criar conta':'Já tem conta? Entrar',{color:C.lav})}</Pressable></>);
 let body:any;
 if(tab==='Exercícios'||tab==='Selecionar'){body=<>{tab==='Selecionar'&&<Pressable accessibilityRole="button" onPress={()=>goTo('Criar treino')} style={{flexDirection:'row',alignItems:'center',paddingVertical:10,marginBottom:8}}><ArrowLeft color={C.lav} size={20}/>{text('Voltar para criação da ficha',{color:C.lav,fontWeight:'600',marginLeft:8})}</Pressable>}{heading(tab==='Selecionar'?'Adicionar exercícios':'Exercícios',tab==='Selecionar'?'Toque nos movimentos para selecionar':'Biblioteca completa · '+library.length+' exercícios')}{input(q,Q,'Buscar exercício')}{groups.length>1&&<ScrollView horizontal style={{maxHeight:42,marginBottom:9}}>{groups.map(g=><Pressable key={g} onPress={()=>G(g)} style={{backgroundColor:g===group?C.purple:C.raised,padding:9,borderRadius:18,marginRight:7}}>{text(g,{fontSize:12})}</Pressable>)}</ScrollView>}{box(list)}{tab==='Selecionar'&&btn('Adicionar '+picked.length,()=>goTo('Criar treino'))}</>}
 else if(tab==='Criar treino'){
  body=<>{heading('Criar treino','Monte uma ficha no seu ritmo')}
   <Pressable onPress={()=>goTo('Criar com IA')} style={{backgroundColor:C.card,borderRadius:18,padding:16,borderWidth:1,borderColor:C.purple,marginBottom:10,flexDirection:'row',alignItems:'center'}}>
    <Sparkles color={C.lav} size={22}/>
    <View style={{marginLeft:12,flex:1}}>
     {text('Criar com inteligência artificial',{fontWeight:'700',fontSize:16})}
     {text('Descreva seu objetivo e receba uma sugestão editável.',{color:C.muted,fontSize:12,marginTop:4})}
    </View>
    {text('›',{color:C.lav,fontSize:24})}
   </Pressable>
   <Pressable accessibilityRole="button" onPress={()=>goTo('Importar ficha')} style={{backgroundColor:C.card,borderRadius:18,padding:16,borderWidth:1,borderColor:C.border,marginBottom:10,flexDirection:'row',alignItems:'center'}}>
    <FileText color={C.lav} size={22}/><View style={{marginLeft:12,flex:1}}>{text('Importar ficha por prompt',{fontWeight:'700',fontSize:16})}{text('Cole uma ficha pronta e organize dias, séries e repetições.',{color:C.muted,fontSize:12,marginTop:4})}</View>{text('›',{color:C.lav,fontSize:24})}
   </Pressable>
   {input(name,N,'Nome da ficha')}
   {box(<>{text('Exercícios selecionados: '+picked.length,{color:C.muted})}{btn('Escolher exercícios',()=>goTo('Selecionar'),true)}</>)}
   {btn('Salvar ficha',()=>{
    if(!picked.length)return Alert.alert('Escolha exercícios','Selecione pelo menos um exercício.');
    W(a=>[...a,{name:name.trim()||'Minha ficha',items:picked}]);P([]);goTo('Minhas fichas');
    Alert.alert('Ficha salva','Ela já está disponível em Minhas fichas.');
   })}
  </>;
 }
 else if(tab==='Criar com IA'){body=<><Pressable accessibilityRole="button" onPress={()=>goTo('Criar treino')} style={{flexDirection:'row',alignItems:'center',paddingVertical:10,marginBottom:8}}><ArrowLeft color={C.lav} size={20}/>{text('Voltar para criação da ficha',{color:C.lav,fontWeight:'600',marginLeft:8})}</Pressable>{heading('Criar com IA','Descreva a ficha que você precisa')}{!authUser&&<Pressable onPress={()=>goTo('Perfil')} style={{backgroundColor:C.panel,borderRadius:13,padding:12,marginBottom:10}}>{text('Entre na sua conta para gerar fichas com IA.',{color:C.lav})}</Pressable>}{box(<>{text('A IA considera seu objetivo, experiência, frequência, equipamentos e limitações informadas.',{color:C.muted,lineHeight:20})}<TextInput multiline value={aiPrompt} onChangeText={AI} placeholder="Ex.: ficha de 3 dias para hipertrofia, nível iniciante, com halteres. Tenho 45 minutos por sessão." placeholderTextColor={C.disabled} textAlignVertical="top" style={{minHeight:120,color:C.white,backgroundColor:C.panel,borderWidth:1,borderColor:C.border,borderRadius:13,padding:13,marginTop:12}}/></>)}{aiError?text(aiError,{color:'#F46B79',marginBottom:8}):null}{btn(aiLoading?'Gerando sugestão…':'Gerar sugestão',()=>{void generateAiWorkout()},aiLoading)}{aiDraft.length>0&&box(<>{text('Revise a sugestão',{fontWeight:'700',fontSize:17})}{aiDraft.map(e=><Pressable key={e.id} onPress={()=>AIDraft(a=>a.filter(x=>x.id!==e.id))} style={{paddingVertical:11,borderBottomWidth:1,borderBottomColor:C.border}}>{text(e.nome+' · '+e.grupo_muscular,{fontSize:14})}{text('Toque para remover',{color:C.muted,fontSize:11,marginTop:3})}</Pressable>)}{btn('Revisar e ajustar ficha',()=>{P(aiDraft.map(e=>String(e.id)));goTo('Criar treino')},!aiDraft.length)}</>)}</>}
 else if(tab==='Importar ficha'){const missing=importDraft.flatMap(day=>day.exercises.filter(exercise=>!exercise.exerciseId));const totalExercises=importDraft.reduce((total,day)=>total+day.exercises.length,0);body=<><Pressable accessibilityRole="button" onPress={()=>goTo('Criar treino')} style={{flexDirection:'row',alignItems:'center',paddingVertical:10,marginBottom:8}}><ArrowLeft color={C.lav} size={20}/>{text('Voltar para criação da ficha',{color:C.lav,fontWeight:'600',marginLeft:8})}</Pressable>{heading('Importar ficha','Cole o texto completo do seu treino')}{input(importName,ImportName,'Nome da ficha')}{box(<><TextInput multiline value={importPrompt} onChangeText={ImportPrompt} placeholder={'SEGUNDA-FEIRA – TREINO A\nPeito e costas\n1. Supino reto com barra – 3x8–12'} placeholderTextColor={C.disabled} textAlignVertical="top" style={{minHeight:220,color:C.white,backgroundColor:C.panel,borderWidth:1,borderColor:C.border,borderRadius:13,padding:13}}/>{text('Formatos aceitos: 3x8–12, 3 séries de 10 repetições e 3x20–40 segundos.',{color:C.muted,fontSize:12,lineHeight:18,marginTop:10})}</>)}{importError?text(importError,{color:'#F46B79',marginBottom:8}):null}{btn('Interpretar ficha',parseImportedWorkout)}{importWarning?box(<>{text(importWarning,{color:'#F2BB58',fontWeight:'700'})}{text('Confira a divisão antes de salvar.',{color:C.muted,fontSize:12,marginTop:5})}</>):null}{importDraft.length>0&&<>{text(`${importDraft.length} treinos · ${totalExercises} exercícios`,{fontSize:20,fontWeight:'700',marginBottom:10})}{missing.length>0&&box(<>{text(missing.length+' exercício(s) não foram encontrados no catálogo.',{color:'#F2BB58',fontWeight:'700'})}{text('Eles não serão salvos até serem associados a um exercício existente.',{color:C.muted,fontSize:12,marginTop:5})}</>)}{importDraft.map(day=>box(<>{text((day.identifier||day.label)+(day.weekday?' · '+day.weekday:'')+' · '+(day.title||'Treino'),{fontSize:17,fontWeight:'700'})}{day.exercises.map((exercise,index)=><View key={exercise.name+index} style={{paddingVertical:10,borderBottomWidth:1,borderBottomColor:C.border}}>{text((exercise.exerciseId?'✓ ':'! ')+exercise.name,{color:exercise.exerciseId?C.white:'#F2BB58',fontWeight:'600'})}{text(prescriptionLabel(exercise),{color:C.muted,fontSize:12,marginTop:3})}</View>)}</>))}{btn('Salvar ficha importada',saveImportedWorkout,missing.length>0)}</>}</>}
 else if(tab==='Escolher treino'){const selectedWorkout=selectionWorkout===null?null:workouts[selectionWorkout];const selectedDays=selectedWorkout?workoutDays(selectedWorkout):[];body=<><Pressable accessibilityRole="button" onPress={()=>goTo('Minhas fichas')} style={{flexDirection:'row',alignItems:'center',paddingVertical:10,marginBottom:8}}><ArrowLeft color={C.lav} size={20}/>{text('Voltar para minhas fichas',{color:C.lav,fontWeight:'600',marginLeft:8})}</Pressable>{heading('Escolher treino','Selecione uma ficha e uma sessão')}{workouts.map((workout,index)=><Pressable key={workout.name+index} onPress={()=>{SetSelectionWorkout(index);SetSelectionDay(null)}} style={{backgroundColor:selectionWorkout===index?C.purple:C.card,borderRadius:16,padding:15,marginBottom:9,borderWidth:1,borderColor:selectionWorkout===index?C.lav:C.border}}>{text(workout.name,{fontSize:17,fontWeight:'700'})}{text(workoutDays(workout).length+' sessões disponíveis',{color:selectionWorkout===index?C.white:C.muted,fontSize:12,marginTop:5})}</Pressable>)}{selectedWorkout&&box(<>{text('Escolha o dia ou sessão',{fontSize:17,fontWeight:'700',marginBottom:9})}{selectedDays.map((day,index)=><Pressable key={day.label+index} onPress={()=>SetSelectionDay(index)} style={{backgroundColor:selectionDay===index?C.purple:C.raised,borderRadius:13,padding:13,marginVertical:5,borderWidth:1,borderColor:selectionDay===index?C.lav:C.border}}>{text((day.identifier||day.label)+(day.weekday?' · '+day.weekday:'')+' · '+(day.title||'Treino'),{fontWeight:'700'})}{text(day.exercises.length+' exercícios',{color:selectionDay===index?C.white:C.muted,fontSize:12,marginTop:4})}</Pressable>)}{btn('Começar treino',()=>{if(selectionDay===null)return;startWorkout(selectedWorkout,selectionDay)},selectionDay===null)}</>)}</>}
 else if(tab==='Minhas fichas'){body=<>{heading('Minhas fichas','Seus treinos, organizados')}{workouts.length?workouts.map((w,i)=>box(<>{text(w.name,{fontSize:18,fontWeight:'700'})}{text(w.items.length+' exercícios no total',{color:C.muted,marginVertical:7})}{w.days?.map(day=>text((day.identifier||day.label)+(day.title?' · '+day.title:'')+' · '+day.exercises.length+' exercícios',{color:C.muted,fontSize:12,marginBottom:3}))}{btn('Iniciar treino',()=>startOrChoose(w))}</>)):box(<>{text('Sua primeira ficha começa aqui',{fontSize:18,fontWeight:'700'})}{btn('Criar ficha',()=>goTo('Criar treino'))}</>)}</>}
 else if(tab==='Treino'&&session){const activeIndex=Math.min(session.activeExerciseIndex,Math.max(0,session.exercises.length-1));const activeExercise=session.exercises[activeIndex];const activeGroup=activeExercise?library.find(exercise=>exercise.id===activeExercise.exerciseId)?.grupo_muscular:null;const progress=totalSessionSets?completedSessionSets/totalSessionSets:0;body=<>{heading(session.name,session.dayLabel+' · Treino em andamento')}{box(<>{text(fmt(elapsed),{fontSize:38,fontWeight:'800',color:C.lav,textAlign:'center'})}{text('TEMPO DE TREINO',{fontSize:11,color:C.muted,textAlign:'center'})}</>)}{box(<>{text(`Progresso do treino: ${completedSessionSets} de ${totalSessionSets} séries concluídas`,{fontWeight:'700'})}<View style={{height:9,backgroundColor:C.raised,borderRadius:6,overflow:'hidden',marginTop:10}}><View style={{height:9,width:`${Math.round(progress*100)}%`,backgroundColor:C.purple,borderRadius:6}}/></View></>)}{activeExercise?box(<>{text(activeExercise.name.toUpperCase(),{fontSize:20,fontWeight:'800'})}{activeGroup?text('Grupo muscular: '+activeGroup,{color:C.muted,marginTop:6}):null}{text(`Séries: ${activeExercise.plannedSets??'não informado'}`,{color:C.muted,marginTop:4})}{text(`Repetições previstas: ${activeExercise.reps||'não informadas'}`,{color:C.muted,marginTop:4})}{activeExercise.restSeconds!==undefined?text(`Descanso: ${activeExercise.restSeconds} segundos`,{color:C.muted,marginTop:4}):null}{activeExercise.durationSeconds?text(`Tempo previsto: ${activeExercise.durationSeconds} segundos`,{color:C.muted,marginTop:4}):null}{activeExercise.notes?text('Observações: '+activeExercise.notes,{color:C.muted,marginTop:4}):null}{activeExercise.sets.length===0&&text('As séries não foram informadas nesta ficha. Adicione uma série para registrar o exercício.',{color:'#F2BB58',fontSize:12,marginTop:12})}{activeExercise.sets.map((set,setIndex)=><View key={set.setNumber} style={{backgroundColor:set.done?C.green:C.panel,borderRadius:13,padding:11,marginTop:10,borderWidth:1,borderColor:set.done?C.green:C.border}}>{text(`Série ${set.setNumber}`,{fontWeight:'700'})}{text(`Repetições previstas: ${activeExercise.reps||'não informadas'}`,{color:set.done?C.white:C.muted,fontSize:12,marginTop:3})}<View style={{flexDirection:'row',gap:8,marginTop:8}}><TextInput placeholder="Carga (kg)" keyboardType="decimal-pad" placeholderTextColor={C.disabled} value={set.weight} onChangeText={value=>updateSessionSet(activeIndex,setIndex,{weight:value})} style={{flex:1,color:C.white,backgroundColor:C.card,padding:10,borderRadius:10}}/><TextInput placeholder="Reps realizadas" keyboardType="number-pad" placeholderTextColor={C.disabled} value={set.reps} onChangeText={value=>updateSessionSet(activeIndex,setIndex,{reps:value})} style={{flex:1,color:C.white,backgroundColor:C.card,padding:10,borderRadius:10}}/><Pressable accessibilityRole="checkbox" accessibilityState={{checked:set.done}} onPress={()=>toggleSessionSet(activeIndex,setIndex)} style={{backgroundColor:set.done?C.green:C.purple,padding:10,borderRadius:10,justifyContent:'center'}}><Check color="white" size={20}/></Pressable></View></View>)}{activeExercise.sets.length===0?btn('Adicionar série',()=>addSessionSet(activeIndex),true):null}</>):box(<>{text('Nenhum exercício nesta sessão',{fontWeight:'700'})}</>)}<View style={{flexDirection:'row',gap:8,marginVertical:6}}><Pressable onPress={()=>S(current=>current&&({...current,activeExerciseIndex:Math.max(0,activeIndex-1)}))} style={{flex:1,backgroundColor:C.raised,borderRadius:13,padding:13,alignItems:'center'}}>{text('‹ Anterior',{fontWeight:'700'})}</Pressable><Pressable onPress={()=>S(current=>current&&({...current,activeExerciseIndex:Math.min(current.exercises.length-1,activeIndex+1)}))} style={{flex:1,backgroundColor:C.raised,borderRadius:13,padding:13,alignItems:'center'}}>{text('Próximo ›',{fontWeight:'700'})}</Pressable></View>{text(`Exercício ${activeIndex+1} de ${session.exercises.length}`,{color:C.muted,textAlign:'center',fontSize:12})}{btn('Finalizar treino',()=>allSeriesComplete?completeSession():Alert.alert('Séries pendentes','Conclua todas as séries da sessão para finalizar o treino.'),!allSeriesComplete)}</>}
 else if(tab==='Resumo do treino'&&summary){const completed=summary.exercises.reduce((total,exercise)=>total+exercise.sets.filter(set=>set.done).length,0);const volume=summary.exercises.reduce((total,exercise)=>total+exercise.sets.reduce((sum,set)=>sum+(Number(set.weight.replace(',','.'))||0)*(Number(set.reps)||0),0),0);body=<>{heading('Treino finalizado!','Seu registro foi salvo no histórico')}{box(<>{text(summary.name,{fontSize:19,fontWeight:'800'})}{text(summary.dayLabel,{color:C.lav,fontWeight:'700',marginTop:5})}</>)}{box(<>{text('Duração',{color:C.muted,fontSize:12})}{text(fmt(summary.durationSeconds),{fontSize:30,fontWeight:'800',color:C.lav,marginTop:4})}{text('Exercícios concluídos: '+summary.exercises.length,{color:C.muted,marginTop:10})}{text('Séries concluídas: '+completed,{color:C.muted,marginTop:4})}{text('Volume registrado: '+volume.toFixed(2)+' kg',{color:C.muted,marginTop:4})}</>)}{btn('Voltar ao início',()=>goTo('Início'))}{btn('Ver perfil e histórico',()=>goTo('Perfil'),true)}</>}
 else if(tab==='Perfil'){body=<>{heading('Perfil','PULSO · Seu treino no seu ritmo')}{box(<>{text('Sequência atual',{color:C.muted,fontSize:12})}<View style={{flexDirection:'row',alignItems:'center',marginTop:5}}><Flame color="#F2BB58" size={30} fill="#F2BB58"/>{text(String(currentStreak),{fontSize:32,fontWeight:'800',marginLeft:8})}{text(currentStreak===1?' dia':' dias',{color:C.muted,marginLeft:5})}</View>{text('Finalize um treino para manter o foguinho aceso.',{color:C.muted,fontSize:12,marginTop:5})}</>)}{calendarCard}{history.length>0&&box(<>{text('Histórico de treinos',{fontSize:18,fontWeight:'700',marginBottom:8})}{history.slice(0,8).map(entry=><View key={entry.id} style={{paddingVertical:10,borderBottomWidth:1,borderBottomColor:C.border}}>{text(entry.name+' · '+entry.dayLabel,{fontWeight:'700'})}{text(new Date(entry.finishedAt).toLocaleDateString('pt-BR')+' · '+fmt(entry.durationSeconds),{color:C.muted,fontSize:12,marginTop:4})}{text(entry.exercises.length+' exercícios · '+entry.exercises.reduce((total,exercise)=>total+exercise.sets.filter(set=>set.done).length,0)+' séries',{color:C.muted,fontSize:12,marginTop:3})}</View>)}</>)}{profileCard}{accountCard}</>}
 else {body=<>{heading(profile.name?`Olá, ${profile.name}.`:'Olá, atleta.','Pronto para treinar no seu ritmo?')}{box(<>{text('SEU PRÓXIMO TREINO',{fontSize:11,color:C.muted})}{text(workouts[0]?.name||'Crie sua primeira ficha',{fontSize:19,fontWeight:'700',marginVertical:8})}{btn(session?'Continuar treino':'Iniciar treino',()=>session?goTo('Treino'):workouts[0]?startOrChoose(workouts[0]):goTo('Criar treino'))}</>)}{btn('Explorar exercícios',()=>goTo('Exercícios'),true)}</>}
 return <SafeAreaView edges={['top','left','right']} style={{flex:1,backgroundColor:C.bg}}><StatusBar barStyle="light-content"/><View style={{paddingHorizontal:18,paddingTop:10,flex:1}}><View style={{flexDirection:'row',alignItems:'center',marginBottom:16}}><View style={{backgroundColor:C.purple,padding:8,borderRadius:11,marginRight:9}}><Activity color="white" size={18}/></View>{text('PULSO',{fontWeight:'800',letterSpacing:2,fontSize:19})}<View style={{flex:1}}/>{session&&text(fmt(elapsed),{color:C.lav,fontWeight:'700'})}</View><Animated.View {...swipeResponder.panHandlers} style={{flex:1,transform:[{translateX:slideX}]}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:20}}>{body}</ScrollView></Animated.View></View><View style={{backgroundColor:C.panel,borderTopWidth:1,borderColor:C.border,paddingTop:9,paddingBottom:Math.max(insets.bottom,9),flexDirection:'row',justifyContent:'space-around'}}>{MAIN_TABS.map(([label,Icon])=><Pressable key={label} onPress={()=>navigate(label,MAIN_TABS.findIndex(([name])=>name===label)>tabIndex?-1:1)} style={{alignItems:'center',minWidth:56,minHeight:44,justifyContent:'center'}}><Icon size={20} color={tab===label?C.lav:C.disabled}/><Text style={{fontSize:9,color:tab===label?C.lav:C.disabled,marginTop:3}}>{label==='Minhas fichas'?'Fichas':label==='Criar treino'?'Criar':label}</Text></Pressable>)}</View></SafeAreaView>
}
export default function App(){return <SafeAreaProvider><PulsoApp/></SafeAreaProvider>}

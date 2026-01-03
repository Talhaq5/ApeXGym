import React, { useState, useEffect } from 'react';
import { 
  View, Text, StyleSheet, ScrollView, SafeAreaView, StatusBar, 
  TouchableOpacity, TextInput, Alert, ActivityIndicator, FlatList, Modal, Image,
} from 'react-native';
import auth from '@react-native-firebase/auth';
import firestore from '@react-native-firebase/firestore';
import { launchImageLibrary } from 'react-native-image-picker';
import { KeyboardAvoidingView, Platform } from 'react-native';








const App = () => {
  // ============================================================
  // 1. TÜM STATE TANIMLARI (EN ÜSTTE OLMALI - ASLA YERİNİ DEĞİŞTİRME)
  // ============================================================
  
  // --- Oturum ---
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<any>(null); 
  const [userData, setUserData] = useState<any>(null);

  // --- Navigasyon ---
  const [currentScreen, setCurrentScreen] = useState('home'); 
  const [aiInnerTab, setAiInnerTab] = useState('workout'); // workout, diet, chat, camera

  // --- Form ---
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // --- Ödeme ---
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<any>(null);
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardDate, setCardDate] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  // --- Veriler ---
  // Başlangıç değeri boş dizi [] yaptık ki forEach hatası almayalım
  const [activityLogs, setActivityLogs] = useState<any[]>([]); 
  
  // AI Sohbet
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([
    { id: '1', sender: 'ai', text: 'Merhaba! Ben ApeX GYM AI. Hangi hareketi analiz etmemi istersin?' }
  ]);

  // AI Kamera Analizi (Simülasyon)
  // --- AI ANALİZ ---
const [analysisImage, setAnalysisImage] = useState<string | null>(null);
const [analysisResult, setAnalysisResult] = useState<string | null>(null);
const [isAnalyzing, setIsAnalyzing] = useState(false);

  // --- PROFİL BİLGİLERİ ---
const [profileName, setProfileName] = useState('');
const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
const [age, setAge] = useState('');
const [height, setHeight] = useState('');
const [weight, setWeight] = useState('');
const [gender, setGender] = useState<'male' | 'female' | ''>('');
const [isSavingProfile, setIsSavingProfile] = useState(false);


  // Hedefler
  const [goals, setGoals] = useState([
    { id: '1', text: 'Haftada 4 gün antrenman yap', completed: true },
    { id: '2', text: 'Günde 3 litre su iç', completed: false },
  ]);
  const [newGoal, setNewGoal] = useState('');


  // YENİ: AI Workout Plan
  const [workoutPlan, setWorkoutPlan] = useState<string | null>(null);
  const [isLoadingPlan, setIsLoadingPlan] = useState(false);

  // ============================================================
  // 2. DİNLEYİCİLER (useEffect) - HİÇBİR "IF/RETURN" ALTINDA OLAMAZ
  // ============================================================

  // A. Kullanıcı Giriş/Çıkış
  useEffect(() => {
    const subscriber = auth().onAuthStateChanged((userState) => {
      setUser(userState);
      if (initializing) setInitializing(false);
    });
    return subscriber;
  }, []);
useEffect(() => {
  if (!user) return;

  const unsubscribe = firestore()
    .collection('users')
    .doc(user.uid)
    .onSnapshot(doc => {
      if (doc.exists()) {
        const data = doc.data();

        setProfileName(data?.name || '');
        setProfilePhoto(data?.photoUrl || null);
        setAge(data?.age?.toString() || '');
        setHeight(data?.height?.toString() || '');
        setWeight(data?.weight?.toString() || '');
        setGender(data?.gender || '');
      }
    });

  return () => unsubscribe();
}, [user]);


  // B. Verileri Dinle
  useEffect(() => {
    // Kullanıcı yoksa temizle ama hook çalışmaya devam etsin (Return etme)
    if (!user) {
        setUserData(null);
        setActivityLogs([]);
        return; 
    }

    // 1. Kullanıcı Verisi
    const userSub = firestore().collection('users').doc(user.uid)
      .onSnapshot((doc: any) => { 
        if (doc && doc.exists) setUserData(doc.data()); 
      }, err => console.log(err));

    // 2. Geçmiş Verisi (KORUMALI)
    const logSub = firestore().collection('activity_logs')
      .where('userId', '==', user.uid)
      .orderBy('date', 'desc')
      .onSnapshot(qs => {
        const logs: any[] = [];
        // HATA ÇÖZÜMÜ: qs (QuerySnapshot) var mı kontrol et
        if (qs) {
            qs.forEach(doc => {
                const data = doc.data();
                let dateStr = "Bugün";
                if(data.date) { 
                    try { dateStr = data.date.toDate().toLocaleDateString('tr-TR', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'}); } catch(e){} 
                }
                logs.push({ ...data, id: doc.id, formattedDate: dateStr });
            });
        }
        setActivityLogs(logs);
      }, err => console.log(err));

    return () => { userSub(); logSub(); };
  }, [user]);

  // YENİ: Workout Plan Yükleme (Tab değiştiğinde)
  useEffect(() => {
    if (aiInnerTab === 'workout' && !workoutPlan && !isLoadingPlan) {
      generateWorkoutPlan();
    }
  }, [aiInnerTab]);

  // ============================================================
  // 3. FONKSİYONLAR
  // ============================================================
//profil fotoğraf seçme//
const pickImage = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.7,
      });

      if (!result.didCancel && result.assets?.[0]?.uri) {
        setProfilePhoto(result.assets[0].uri);
      }
    } catch (e) {
      console.log('Image pick error:', e);
    }
  };

  // --- PROFİL KAYDETME ---//
  const saveProfile = async () => {
  if (!user) return;

  if (!age || !height || !weight || !gender) {
    Alert.alert('Uyarı', 'Tüm alanları doldurunuz');
    return;
  }

  setIsSavingProfile(true);

  try {
    await firestore()
      .collection('users')
      .doc(user.uid)
      .set(
        {
          name: profileName,
          age: Number(age),
          height: Number(height),
          weight: Number(weight),
          gender: gender,
          photoUrl: profilePhoto || null,
          updatedAt: firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    Alert.alert('Başarılı', 'Profil güncellendi');
  } catch (e) {
    Alert.alert('Hata', 'Profil kaydedilemedi');
  }

  setIsSavingProfile(false);
};

// --- HEDEFLER ---
const addGoal = () => {
  if (newGoal.trim() === '') {
    Alert.alert('Uyarı', 'Hedef boş olamaz');
    return;
  }

  setGoals(prev => [
    ...prev,
    {
      id: Date.now().toString(),
      text: newGoal,
      completed: false,
    },
  ]);
  setNewGoal('');
};

const toggleGoal = (id: string) => {
  setGoals(prev =>
    prev.map(goal =>
      goal.id === id
        ? { ...goal, completed: !goal.completed }
        : goal
    )
  );
};
// --- KAYIT & GİRİŞ & ÇIKIŞ ---//

  const handleRegister = async () => {
    if(!email || !password || !name) { Alert.alert("Hata", "Alanları doldurunuz."); return; }
    try {
      const res = await auth().createUserWithEmailAndPassword(email, password);
      // 'remaningEntries' (senin DB ismin) ile kaydediyoruz
      await firestore().collection('users').doc(res.user.uid).set({
        userId: res.user.uid, name: name, email: email, role: 'free', remaningEntries: 3, 
        createdAt: firestore.FieldValue.serverTimestamp()
      });
      Alert.alert("Başarılı", "Kayıt olundu. 3 Hak tanımlandı.");
    } catch (e: any) { Alert.alert("Kayıt Hatası", e.message); }
  };
//--- GİRİŞ ---//
  const handleLogin = async () => {
    if(!email || !password) { Alert.alert("Hata", "Bilgileri giriniz."); return; }
    try { await auth().signInWithEmailAndPassword(email, password); } 
    catch (e: any) { Alert.alert("Hata", "Giriş başarısız."); }
  };
//--- ÇIKIŞ ---//
  const handleLogout = async () => { await auth().signOut(); };

  // --- ÖDEME SİSTEMİ ---
  const openPaymentModal = (pkg: any) => {
      setSelectedPackage(pkg);
      setCardName(''); setCardNumber(''); setCardDate(''); setCardCvv('');
      setShowPaymentModal(true);
  };
//--- ÖDEME İŞLEME ---//
  const processPayment = async () => {
      if (!cardName || cardNumber.length < 16 || !cardDate || !cardCvv) {
          Alert.alert("Eksik Bilgi", "Lütfen kart bilgilerini kontrol ediniz.");
          return;
      }
      setIsProcessingPayment(true);
      setTimeout(async () => {
          try {
              if(!user || !selectedPackage) return;
              await firestore().collection('users').doc(user.uid).update({
                  role: 'premium',
                  remaningEntries: firestore.FieldValue.increment(selectedPackage.entries)
              });
              setIsProcessingPayment(false);
              setShowPaymentModal(false);
              Alert.alert("Ödeme Başarılı! 🎉", `${selectedPackage.name} paketi tanımlandı.`);
              setCurrentScreen('home');
          } catch (e) {
              setIsProcessingPayment(false);
              Alert.alert("Hata", "İşlem sırasında bir sorun oluştu.");
          }
      }, 2000);
     

  };

  // --- QR GİRİŞ ---
  const handleEntry = async () => {
    if (!user || !userData) return;
    const credit = userData.remaningEntries ?? userData.remainingEntries ?? 0;
    
    if (credit <= 0) { Alert.alert("⛔ Yetersiz Bakiye", "Giriş hakkınız bitmiş. Lütfen paket satın alın."); return; }

    try {
      await firestore().collection('users').doc(user.uid).update({ remaningEntries: firestore.FieldValue.increment(-1) });
      await firestore().collection('activity_logs').add({
        userId: user.uid, type: 'Turnike Girişi', duration: '90 dk', calories: '450', date: firestore.FieldValue.serverTimestamp()
      });
      Alert.alert("✅ Başarılı", "Turnike açıldı. İyi antrenmanlar!");
    } catch (e) { console.error(e); }
  };
  // 🔹// AI ANALİZ FOTO SEÇ//
const pickAnalysisImage = async () => {
  try {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.8,
    });

    if (!result.didCancel && result.assets?.[0]?.uri) {
      setAnalysisImage(result.assets[0].uri);
      setAnalysisResult(null);
    }
  } catch (e) {
    console.log('Analysis image error:', e);
  }
};

  // --- AI KAMERA ---
 const analyzeWithAI = async () => {
  if (!analysisImage) return;

  setIsAnalyzing(true);

  try {
    const apiKey = 'AIzaSyC_cm1Of9zNFkrTvlIB_rcd8kqr9ob8mNk';

    const base64Image = await fetch(analysisImage)
      .then(res => res.blob())
      .then(blob => {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = reader.result?.toString().split(',')[1];
            resolve(base64 || '');
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      });



//aı analiz //
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text:
                    'Bu görselde bir spor aleti var bu aletin nasıl kullanıldığını kullanıcıya anlat ve doğru kullanım için 3 öneride bulun.',
                },
                {
                  inlineData: {
                    mimeType: 'image/jpeg',
                    data: base64Image,
                  },
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json();
    setAnalysisResult(
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
        'Analiz yapılamadı.'
    );
  } catch (e) {
    setAnalysisResult('Analiz sırasında hata oluştu.');
  }

  setIsAnalyzing(false);
};





  // --- GÜNCELLENMİŞ AI SOHBET (YENİ MODEL) ---
  const sendMessage = async () => {
    if (chatMessage.trim() === '') return;

    const userMsg = { id: Date.now().toString(), sender: 'user', text: chatMessage };
    setChatHistory(prev => [...prev, userMsg]);
    setChatMessage(''); 

    try {
      // 1. BURAYA YENİ ALDIĞIN API ANAHTARINI YAPIŞTIR 👇
      const apiKey = 'AIzaSyC_cm1Of9zNFkrTvlIB_rcd8kqr9ob8mNk'; 
      
      // 2. MODELİ GÜNCELLEDİK: 'gemini-2.5-flash'
      const url =  `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `Sen ApeX GYM adında, enerjik ve yardımsever bir spor koçusun. Kullanıcı sana şunu sordu: "${userMsg.text}". Ona Türkçe, kısa, motive edici ve uzman bir cevap ver.`
            }]
          }]
        })
      });

      const data = await response.json();
      
      if (data.error) {
          console.error("API Error:", data.error);
          setChatHistory(prev => [...prev, { id: Date.now().toString(), sender: 'ai', text: `Bir sorun oluştu: ${data.error.message}` }]);
          return;
      }

      if (data.candidates && data.candidates.length > 0) {
          const aiResponse = data.candidates[0].content.parts[0].text;
          const aiMsg = { id: (Date.now() + 1).toString(), sender: 'ai', text: aiResponse };
          setChatHistory(prev => [...prev, aiMsg]);
      } else {
          setChatHistory(prev => [...prev, { id: Date.now().toString(), sender: 'ai', text: 'Cevap alınamadı.' }]);
      }

    } catch (error: any) {
      console.error("Network Error:", error);
      setChatHistory(prev => [...prev, { id: Date.now().toString(), sender: 'ai', text: 'İnternet bağlantını kontrol et.' }]);
    }
  };

  // YENİ: AI Workout Plan Oluşturma
  const generateWorkoutPlan = async () => {
    if (!userData) return;
    setIsLoadingPlan(true);

    try {
      const apiKey = 'AIzaSyC_cm1Of9zNFkrTvlIB_rcd8kqr9ob8mNk'; 
      const url = `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      
      // Prompt'u kullanıcıya göre kişiselleştir (ör: role'e göre detay seviyesi)
      const prompt = `Sen ApeX GYM AI spor koçusun. Kullanıcı: ${userData.name}, rol: ${userData.role}. 
      Ona haftalık bir antrenman planı hazırla. ${userData.role === 'premium' ? 'Detaylı, hareket açıklamaları ve set/tekrar ile.' : 'Basit ve temel.'} 
      Türkçe olsun, motive edici başlıklar kullan. Örnek format: 
      **Pazartesi: Üst Vücut**
      - Hareket 1: Açıklama (set x tekrar)
      ...`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }]
        })
      });

      const data = await response.json();
      
      if (data.error) {
        console.error("API Error:", data.error);
        setWorkoutPlan('Plan oluşturulurken bir hata oluştu. Lütfen tekrar dene.');
        return;
      }

      if (data.candidates && data.candidates.length > 0) {
        setWorkoutPlan(data.candidates[0].content.parts[0].text);
      } else {
        setWorkoutPlan('Plan alınamadı. İnternetini kontrol et.');
      }

    } catch (error: any) {
      console.error("Network Error:", error);
      setWorkoutPlan('Bağlantı sorunu. Lütfen tekrar dene.');
    } finally {
      setIsLoadingPlan(false);
    }
  };

  // --- PROFİL BUTONLARI ---
  const handleProfileOption = (option: string) => {
      Alert.alert(option, "Bu özellik yakında aktif olacak!");
  };

  // ============================================================
  // 4. EKRAN RENDER FONKSİYONLARI
  // ============================================================

  const renderAuthScreen = () => (
    <View style={[styles.container, {justifyContent:'center', padding:30}]}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        <View style={{alignItems:'center', marginBottom:40}}>
            <Text style={{fontSize:60}}>💪</Text>
            <Text style={styles.headerTitle}>ApeX GYM</Text>
            <Text style={{color:'#94a3b8'}}>{isRegistering ? 'Yeni Üyelik' : 'Üye Girişi'}</Text>
        </View>
        {isRegistering && <TextInput style={styles.input} placeholder="Ad Soyad" placeholderTextColor="#64748b" value={name} onChangeText={setName} autoCorrect={false} />}
        <TextInput style={styles.input} placeholder="E-posta" placeholderTextColor="#64748b" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"/>
        <TextInput style={styles.input} placeholder="Şifre" placeholderTextColor="#64748b" secureTextEntry value={password} onChangeText={setPassword}/>
        <TouchableOpacity style={styles.primaryBtn} onPress={isRegistering ? handleRegister : handleLogin}>
            <Text style={styles.btnText}>{isRegistering ? 'Kayıt Ol' : 'Giriş Yap'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setIsRegistering(!isRegistering)} style={{marginTop:20, alignItems:'center'}}><Text style={{color:'#f97316'}}>{isRegistering ? 'Giriş Yap' : 'Kayıt Ol'}</Text></TouchableOpacity>
    </View>
  );

  const renderHomeScreen = () => (
      <ScrollView contentContainerStyle={{padding:20}}>
          <View style={styles.header}>
              <View>
                  <Text style={{color:'#f97316', fontWeight:'bold', fontSize:14}}>🦍 ApeX GYM</Text>
                  <Text style={{color:'white', fontSize:22, fontWeight:'bold'}}>Hoşgeldin, {userData?.name?.split(' ')[0] || 'Sporcu'}</Text>
              </View>
              <View style={{backgroundColor:'#334155', paddingHorizontal:10, paddingVertical:5, borderRadius:8}}>
                   <Text style={{color:'#94a3b8', fontSize:12}}>{userData?.role==='premium'?'Premium':'Standart'}</Text>
              </View>
          </View>
          
          <View style={{flexDirection:'row', gap:10, marginBottom:20}}>
              <View style={[styles.card, {flex:1, marginBottom:0}]}>
                  <Text style={{color:'white', opacity:0.8}}>Kalan Hak</Text>
                  <Text style={{fontSize:36, fontWeight:'bold', color:'white', marginVertical:5}}>{userData?.remaningEntries ?? userData?.remainingEntries ?? 0}</Text>
              </View>
              <TouchableOpacity onPress={() => setCurrentScreen('packages')} style={[styles.card, {flex:1, marginBottom:0, backgroundColor:'#1e293b', justifyContent:'center', alignItems:'center'}]}>
                  <Text style={{fontSize:24}}>🛒</Text>
                  <Text style={{color:'white', fontWeight:'bold', marginTop:5}}>Hak Yükle</Text>
              </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Bugünün Hedefleri</Text>

{goals.map(g => (
  <TouchableOpacity
    key={g.id}
    style={styles.rowItem}
    onPress={() => toggleGoal(g.id)}
    activeOpacity={0.7}
  >
    <Text
      style={{
        color: g.completed ? '#64748b' : 'white',
        textDecorationLine: g.completed ? 'line-through' : 'none',
        flex: 1,
      }}
    >
      {g.text}
    </Text>
    <Text style={{ fontSize: 18 }}>
      {g.completed ? '✅' : '⬜'}
    </Text>
  </TouchableOpacity>
))}
<View style={{ flexDirection: 'row', marginTop: 10 }}>
  <TextInput
    style={[styles.input, { flex: 1, marginBottom: 0 }]}
    placeholder="Yeni hedef ekle"
    placeholderTextColor="#64748b"
    value={newGoal}
    onChangeText={setNewGoal}
  />
  <TouchableOpacity
    style={{
      backgroundColor: '#f97316',
      marginLeft: 10,
      paddingHorizontal: 18,
      borderRadius: 12,
      justifyContent: 'center',
    }}
    onPress={addGoal}
  >
    <Text style={{ color: 'white', fontWeight: 'bold' }}>+</Text>
  </TouchableOpacity>
</View>


          <Text style={[styles.sectionTitle, {marginTop:20}]}>Son Aktiviteler</Text>
          {activityLogs.length === 0 ? <Text style={{color:'#64748b'}}>Kayıt yok.</Text> : 
            activityLogs.slice(0, 5).map((log) => (
                <View key={log.id} style={styles.rowItem}>
                    <View>
                        <Text style={{color:'white', fontWeight:'bold'}}>{log.type}</Text>
                        <Text style={{color:'#94a3b8', fontSize:12}}>{log.formattedDate}</Text>
                    </View>
                    <View style={{alignItems:'flex-end'}}>
                        <Text style={{color:'#f97316'}}>{log.duration}</Text>
                        <Text style={{color:'#64748b', fontSize:11}}>{log.calories} kcal</Text>
                    </View>
                </View>
            ))
          }
      </ScrollView>
  );

  // --- PAKETLER EKRANI (İSTEDİĞİN TASARIM) ---
  const renderPackagesScreen = () => {
    const packages = [
      {
        id: 'temel', name: 'Temel', price: '399 ₺', period: '/ay', entries: 12,
        icon: '⚡', iconBg: '#0ea5e9', 
        features: ['12 giriş hakkı', 'Temel ekipman erişimi', 'Soyunma odası kullanımı', 'Online destek'],
        btnColor: '#334155', isPopular: false
      },
      {
        id: 'premium', name: 'Premium', price: '699 ₺', period: '/ay', entries: 30,
        icon: '⭐', iconBg: '#f97316', 
        features: ['Sınırsız giriş', 'Tüm ekipman erişimi', 'Grup dersleri', 'AI antrenör desteği', 'Beslenme danışmanlığı', 'Özel soyunma odası'],
        btnColor: '#f97316', isPopular: true
      },
      {
        id: 'vip', name: 'VIP', price: '1299 ₺', period: '/ay', entries: 90,
        icon: '👑', iconBg: '#d946ef', 
        features: ['Sınırsız giriş + Misafir', 'Kişisel Antrenör (PT)', 'Sauna & Spa', 'Özel otopark', 'VIP Dolap'],
        btnColor: '#d946ef', isPopular: false
      }
    ];

    return (
      <ScrollView contentContainerStyle={{padding:20}}>
        <View style={{alignItems:'center', marginBottom:20}}>
            <Text style={styles.headerTitle}>Üyelik Paketleri</Text>
            <Text style={{color:'#94a3b8'}}>Size en uygun paketi seçin</Text>
        </View>
        
        {packages.map((pkg, i) => (
            <View key={i} style={[styles.packageCardContainer, pkg.isPopular && {borderColor:'#f97316', borderWidth:1}]}>
                {pkg.isPopular && (
                    <View style={styles.popularBadge}>
                        <Text style={{color:'white', fontSize:12, fontWeight:'bold'}}>★ En Popüler</Text>
                    </View>
                )}
                
                <View style={{flexDirection:'row', alignItems:'center', marginBottom:15}}>
                    <View style={[styles.pkgIconBox, {backgroundColor: pkg.iconBg}]}>
                        <Text style={{fontSize:24}}>{pkg.icon}</Text>
                    </View>
                    <View style={{marginLeft:15}}>
                        <Text style={{color:'white', fontSize:20, fontWeight:'bold'}}>{pkg.name}</Text>
                        <Text style={{color:'white', fontSize:24, fontWeight:'bold'}}>
                            {pkg.price}<Text style={{fontSize:14, color:'#94a3b8'}}>{pkg.period}</Text>
                        </Text>
                    </View>
                </View>

                <View style={{marginBottom:20}}>
                    {pkg.features.map((feat, idx) => (
                        <View key={idx} style={{flexDirection:'row', alignItems:'center', marginBottom:8}}>
                            <Text style={{color:'#10b981', marginRight:10, fontSize:16}}>✓</Text>
                            <Text style={{color:'#cbd5e1', fontSize:14}}>{feat}</Text>
                        </View>
                    ))}
                </View>

                <TouchableOpacity 
                    onPress={() => openPaymentModal(pkg)}
                    style={[styles.pkgButton, {backgroundColor: pkg.btnColor}]}
                >
                    <Text style={{color:'white', fontWeight:'bold', fontSize:16}}>Satın Al</Text>
                </TouchableOpacity>
            </View>
        ))}
        <View style={{height:40}}/> 
      </ScrollView>
    );
  };

  const renderEntryScreen = () => (
    <View style={{flex:1, justifyContent:'center', alignItems:'center', padding:20}}>
        <View style={styles.qrBox}><Text style={{fontSize:120}}>🔳</Text></View>
        <Text style={{color:'white', fontSize:24, fontWeight:'bold', marginTop:30}}>QR Okut</Text>
        <Text style={{color:'#94a3b8', textAlign:'center', marginTop:10, marginBottom:40, paddingHorizontal:20}}>
            Turnikeden geçmek için QR kodu okutun.
        </Text>
        <TouchableOpacity style={[styles.primaryBtn, {width:'80%', height:60}]} onPress={handleEntry}>
            <Text style={{color:'white', fontSize:18, fontWeight:'bold'}}>Giriş Yap (Hak Kullan)</Text>
        </TouchableOpacity>
        <Text style={{color:'#64748b', marginTop:20}}>Kalan: {userData?.remaningEntries ?? 0}</Text>
    </View>
  );

 const renderAICoachScreen = () => (
  <View style={{flex:1}}>

    {/* TAB BAR */}
    <View style={{flexDirection:'row', backgroundColor:'#1e293b', padding:5, margin:10, borderRadius:12}}>
      {['workout','chat','camera'].map(t => (
        <TouchableOpacity
          key={t}
          onPress={() => { setAiInnerTab(t); setAnalysisResult(null); }}
          style={{
            flex:1,
            paddingVertical:10,
            alignItems:'center',
            borderRadius:10,
            backgroundColor: aiInnerTab===t ? '#f97316' : 'transparent'
          }}
        >
          <Text style={{color: aiInnerTab===t ? 'white' : '#94a3b8', fontWeight:'bold'}}>
            {t==='workout'?'Plan':t==='chat'?'AI Sohbet':'Kamera'}
          </Text>
        </TouchableOpacity>
      ))}
    </View>

    {/* AI CHAT */}
    {aiInnerTab === 'chat' && (
      <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
        <View style={{flex:1, padding:20}}>
          <FlatList
            data={chatHistory}
            keyExtractor={item => item.id}
            renderItem={({item}) => (
              <View style={{
                alignSelf: item.sender==='user'?'flex-end':'flex-start',
                backgroundColor: item.sender==='user'?'#f97316':'#1e293b',
                padding:12,
                borderRadius:12,
                marginBottom:8,
                maxWidth:'80%'
              }}>
                <Text style={{color:'white'}}>{item.text}</Text>
              </View>
            )}
          />

          <View style={{flexDirection:'row'}}>
            <TextInput
              value={chatMessage}
              onChangeText={setChatMessage}
              placeholder="AI'ya sor..."
              placeholderTextColor="#94a3b8"
              style={{flex:1, backgroundColor:'#1e293b', borderRadius:10, padding:12, color:'white'}}
            />
            <TouchableOpacity onPress={sendMessage} style={{marginLeft:10, backgroundColor:'#f97316', padding:12, borderRadius:10}}>
              <Text style={{color:'white'}}>Gönder</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    )}

    {/* KAMERA */}
    {aiInnerTab === 'camera' && (
  <View style={{flex:1, padding:20}}>

    {/* SAHTE KAMERA / SCAN ALANI */}
    <View
      style={{
        width:'100%',
        height:350,
        backgroundColor:'#000',
        borderRadius:20,
        justifyContent:'center',
        alignItems:'center',
        borderWidth:2,
        borderColor:'#f97316',
        position:'relative'
      }}
    >
      {/* SCAN ÇERÇEVESİ */}
      <View
        style={{
          width:'80%',
          height:'80%',
          borderWidth:2,
          borderColor:'#22c55e',
          borderRadius:16
        }}
      />

      {/* YÖNERGE */}
      <Text
        style={{
          position:'absolute',
          bottom:15,
          color:'#94a3b8',
          fontSize:14
        }}
      >
        Hareketi bu alana hizala
      </Text>
    </View>

    {/* GALERİDEN FOTO SEÇ */}
    <TouchableOpacity
      style={[styles.primaryBtn, {marginTop:20}]}
      onPress={pickAnalysisImage}
    >
      <Text style={styles.btnText}>Galeriden Fotoğraf Seç</Text>
    </TouchableOpacity>

    {/* ANALİZ BAŞLAT */}
    {analysisImage && (
      <TouchableOpacity
        style={[styles.primaryBtn, {marginTop:10}]}
        onPress={analyzeWithAI}
      >
        <Text style={styles.btnText}>Analizi Başlat</Text>
      </TouchableOpacity>
    )}

    {/* ANALİZ SONUCU */}
    {analysisResult && (
      <View
        style={{
          marginTop:20,
          backgroundColor:'#1e293b',
          padding:15,
          borderRadius:12
        }}
      >
        <Text style={{color:'white'}}>{analysisResult}</Text>
      </View>
    )}

  </View>
)}


    {/* PLAN */}
    {aiInnerTab === 'workout' && (
      <ScrollView contentContainerStyle={{padding:20}}>
        {isLoadingPlan
          ? <ActivityIndicator size="large" color="#f97316"/>
          : <Text style={{color:'white'}}>{workoutPlan}</Text>
        }
      </ScrollView>
    )}

  </View>
);

  const renderMembershipScreen = () => (
     <ScrollView contentContainerStyle={{ padding: 30 }}>
    
    {/* PROFİL FOTO */}
    <TouchableOpacity
      onPress={pickImage}
      activeOpacity={0.8}
      style={{ alignSelf: 'center', marginBottom: 20 }}
    >
      <View
        style={{
          width: 110,
          height: 110,
          borderRadius: 55,
          backgroundColor: '#334155',
          justifyContent: 'center',
          alignItems: 'center',
          borderWidth: 3,
          borderColor: '#f97316',
          overflow: 'hidden',
        }}
      >
        {profilePhoto ? (
          <Image
            source={{ uri: profilePhoto }}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <Text style={{ fontSize: 40, color: 'white' }}>
            {profileName ? profileName.charAt(0).toUpperCase() : 'U'}
          </Text>
        )}
      </View>
      <Text style={{ color: '#94a3b8', marginTop: 8, textAlign: 'center' }}>
        Fotoğraf Değiştir
      </Text>
    </TouchableOpacity>

    {/* AD SOYAD */}
  <View style={styles.profileCard}>
  <Text style={styles.cardLabel}>Ad Soyad</Text>
  <TextInput
    style={styles.cardInput}
    value={profileName}
    onChangeText={setProfileName}
    placeholder="Ad Soyad"
    placeholderTextColor="#64748b"
  />
</View>
    

    {/* EMAIL (SADECE OKUNUR) */}
    <View style={styles.profileCard}>
  <Text style={styles.cardLabel}>E-posta</Text>
  <Text style={{ color: 'white', fontSize: 16 }}>
    {user?.email}
  </Text>
</View>

    {/* Yaş Boy */}
        <View style={{ flexDirection: 'row', gap: 12 }}>
  <View style={[styles.profileCard, { flex: 1 }]}>
    <Text style={styles.cardLabel}>Yaş</Text>
    <TextInput
      style={styles.cardInput}
      value={age}
      onChangeText={setAge}
      keyboardType="numeric"
      placeholder="--"
      placeholderTextColor="#64748b"
    />
  </View>

  <View style={[styles.profileCard, { flex: 1 }]}>
    <Text style={styles.cardLabel}>Boy (cm)</Text>
    <TextInput
      style={styles.cardInput}
      value={height}
      onChangeText={setHeight}
      keyboardType="numeric"
      placeholder="--"
      placeholderTextColor="#64748b"
    />
  </View>
</View>


    <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
  <View style={[styles.profileCard, { flex: 1 }]}>
    <Text style={styles.cardLabel}>Kilo (kg)</Text>
    <TextInput
      style={styles.cardInput}
      value={weight}
      onChangeText={setWeight}
      keyboardType="numeric"
      placeholder="--"
      placeholderTextColor="#64748b"
    />
  </View>
   
   {/* Cinsiyet Seçimi/Kilo */}
  <View style={[styles.profileCard, { flex: 1 }]}>
    <Text style={styles.cardLabel}>Cinsiyet</Text>

    <View style={{ flexDirection: 'row', gap: 8 }}>
      {(['male', 'female']as const).map(g => (
        <TouchableOpacity
          key={g}
          onPress={() => setGender(g)}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 10,
            backgroundColor: gender === g ? '#f97316' : '#020617',
            borderWidth: 1,   
            borderColor: '#1e293b',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: 'white', fontWeight: '600' }}>
            {g === 'male' ? 'Erkek' : 'Kadın'}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  </View>
</View>


    {/* KAYDET */}
    <TouchableOpacity
      style={styles.primaryBtn}
      onPress={saveProfile}
      disabled={isSavingProfile}
    >
      {isSavingProfile ? (
        <ActivityIndicator color="white" />
      ) : (
        <Text style={styles.btnText}>Profili Kaydet</Text>
      )}
    </TouchableOpacity>

    {/* ÇIKIŞ */}
    <TouchableOpacity
      style={[styles.primaryBtn, { backgroundColor: '#ef4444', marginTop: 20 }]}
      onPress={handleLogout}
    >
      <Text style={styles.btnText}>Oturumu Kapat</Text>
    </TouchableOpacity>

  </ScrollView>
  );

  if (initializing) return <View style={styles.center}><ActivityIndicator size="large" color="#f97316"/></View>;
  if (!user) return renderAuthScreen();

  return (
    <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        
        {/* ÖDEME MODALI */}
        <Modal visible={showPaymentModal} animationType="slide" transparent={true}>
            <View style={{flex:1, justifyContent:'flex-end', backgroundColor:'rgba(0,0,0,0.8)'}}>
                <View style={{backgroundColor:'#1e293b', padding:20, borderTopLeftRadius:20, borderTopRightRadius:20}}>
                    <Text style={{color:'white', fontSize:22, fontWeight:'bold', marginBottom:20}}>Ödeme Yap</Text>
                    <View style={{backgroundColor:'#334155', padding:20, borderRadius:16, marginBottom:20, height:180, justifyContent:'space-between'}}>
                        <View><Text style={{color:'#94a3b8', fontSize:12}}>Kart Numarası</Text><Text style={{color:'white', fontSize:22, letterSpacing:2}}>{cardNumber || '**** **** **** ****'}</Text></View>
                        <View style={{flexDirection:'row', justifyContent:'space-between'}}>
                            <View><Text style={{color:'#94a3b8', fontSize:10}}>Sahibi</Text><Text style={{color:'white', fontSize:16, fontWeight:'bold'}}>{cardName.toUpperCase() || 'AD SOYAD'}</Text></View>
                            <View><Text style={{color:'#94a3b8', fontSize:10}}>SKT</Text><Text style={{color:'white', fontSize:16, fontWeight:'bold'}}>{cardDate || 'MM/YY'}</Text></View>
                        </View>
                    </View>
                    <TextInput style={styles.input} placeholder="Kart Sahibi" placeholderTextColor="#64748b" value={cardName} onChangeText={setCardName} />
                    <TextInput style={styles.input} placeholder="Kart Numarası (16 Hane)" placeholderTextColor="#64748b" keyboardType="numeric" maxLength={16} value={cardNumber} onChangeText={setCardNumber} />
                    <View style={{flexDirection:'row', gap:10}}>
                        <TextInput style={[styles.input, {flex:1}]} placeholder="AA/YY" placeholderTextColor="#64748b" maxLength={5} value={cardDate} onChangeText={setCardDate} />
                        <TextInput style={[styles.input, {flex:1}]} placeholder="CVV" placeholderTextColor="#64748b" keyboardType="numeric" maxLength={3} value={cardCvv} onChangeText={setCardCvv} />
                    </View>
                    <View style={{flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginTop:10}}>
                        <View><Text style={{color:'#94a3b8'}}>Tutar</Text><Text style={{color:'#f97316', fontSize:24, fontWeight:'bold'}}>{selectedPackage?.price}</Text></View>
                        <TouchableOpacity style={[styles.primaryBtn, {width:150}]} onPress={processPayment} disabled={isProcessingPayment}>
                            {isProcessingPayment ? <ActivityIndicator color="white"/> : <Text style={styles.btnText}>ÖDE</Text>}
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={{marginTop:15, alignSelf:'center'}} onPress={() => setShowPaymentModal(false)}><Text style={{color:'#ef4444'}}>Vazgeç</Text></TouchableOpacity>
                </View>
            </View>
        </Modal>

        <View style={{flex:1}}>
            {currentScreen === 'home' && renderHomeScreen()}
            {currentScreen === 'packages' && renderPackagesScreen()}
            {currentScreen === 'entry' && renderEntryScreen()}
            {currentScreen === 'aicoach' && renderAICoachScreen()}
            {currentScreen === 'membership' && renderMembershipScreen()}
        </View>
        <View style={styles.bottomNav}>
            {[
                {id:'home', i:'🏠', l:'Ana Sayfa'},
                {id:'packages', i:'📦', l:'Paketler'},
                {id:'entry', i:'🚪', l:'Giriş'},
                {id:'aicoach', i:'🤖', l:'AI Coach'},
                {id:'membership', i:'👤', l:'Profil'},
            ].map(item => {
                const isActive = currentScreen === item.id;
                return (
                <TouchableOpacity key={item.id} onPress={()=>setCurrentScreen(item.id)} style={{flex:1, alignItems:'center', justifyContent:'center'}}>
                    <Text style={{fontSize:22, color:isActive?'#f97316':'#94a3b8'}}>{item.i}</Text>
                    <Text style={{fontSize:10, color:isActive?'#f97316':'#94a3b8', fontWeight:isActive?'bold':'normal'}}>{item.l}</Text>
                </TouchableOpacity>
                );
            })}
        </View>
    </SafeAreaView>
  );
};

// --- STİLLER ---
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  center: { flex: 1, justifyContent:'center', alignItems:'center', backgroundColor:'#0f172a' },
  headerTitle: { color: 'white', fontSize: 28, fontWeight: 'bold' },
  header: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:20 },
  card: { backgroundColor: '#f97316', padding: 20, borderRadius: 16, marginBottom: 20 },
  rowItem: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', padding:15, backgroundColor:'#1e293b', borderRadius:12, marginBottom:10 },
  profileMenuItem: { flexDirection:'row', justifyContent:'space-between', padding:15 },
  sectionTitle: { color:'white', fontSize:18, fontWeight:'bold', marginBottom:15 },
  input: { backgroundColor: '#1e293b', padding: 15, borderRadius: 12, color: 'white', marginBottom: 15, borderWidth: 1, borderColor: '#334155' },
  primaryBtn: { backgroundColor: '#f97316', padding: 15, borderRadius: 12, alignItems: 'center', justifyContent:'center' },
  btnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  qrBox: { width:240, height:240, borderWidth:4, borderColor:'#f97316', borderRadius:24, alignItems:'center', justifyContent:'center', borderStyle:'dashed', backgroundColor:'rgba(249, 115, 22, 0.1)' },
  bottomNav: { flexDirection:'row', backgroundColor:'#1e293b', paddingVertical:10, borderTopWidth:1, borderColor:'#334155', height:80, paddingBottom:15 },
  profileCard: {
  backgroundColor: '#020617',
  borderRadius: 16,
  padding: 14,
  marginBottom: 14,
  borderWidth: 1,
  borderColor: '#1e293b',
},

cardLabel: {
  color: '#94a3b8',
  fontSize: 12,
  marginBottom: 6,
},

cardInput: {
  color: 'white',
  fontSize: 16,
  paddingVertical: 6,
},


  // --- YENİ PAKET KART STİLLERİ ---
  packageCardContainer: { backgroundColor: '#111827', borderRadius: 20, padding: 20, marginBottom: 20, position: 'relative' },
  popularBadge: { position:'absolute', top:-12, alignSelf:'center', backgroundColor:'#f97316', paddingHorizontal:12, paddingVertical:4, borderRadius:12 },
  pkgIconBox: { width:50, height:50, borderRadius:12, alignItems:'center', justifyContent:'center' },
  pkgButton: { width:'100%', padding:15, borderRadius:12, alignItems:'center', marginTop:10 },
});

export default App;
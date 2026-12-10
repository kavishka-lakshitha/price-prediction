// Pages/Buyer/BuyerHome.js
// FreshLanka — Buyer Home Screen (updated)

import React, { useState, useEffect, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useSession } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { ErrorState } from "../../components/feedback";
import { buyerApi } from "../../services/api";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, Image, StyleSheet } from "react-native";
import { Text, TextInput } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useLanguage } from "../../i18n/LanguageContext";
import {
  useFonts, Poppins_400Regular, Poppins_500Medium,
  Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold,
} from "@expo-google-fonts/poppins";
import { MaterialCommunityIcons, MaterialIcons, Ionicons } from "@expo/vector-icons";
import { BASE_URL, FARMER_URL } from "../../config";
import { AppImage } from "../../components/ui";
import { remote } from "../../constants/images";
import { buyerColors as THEME } from "../../theme/buyer";
import { LinearGradient } from "expo-linear-gradient";

const BUYER_HERO = require("../../assets/Images/BuyerSignin.jpg"); // local photo: works offline

const buyerStyles = StyleSheet.create({
  statCard: {
    flex: 1,
    backgroundColor: THEME.card,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: "center",
    shadowColor: THEME.primaryDark,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    elevation: 2,
  },
  statIcon: {
    width: 32, height: 32, borderRadius: 10,
    alignItems: "center", justifyContent: "center", marginBottom: 6,
  },
  statValue: {
    fontSize: 17, fontFamily: "Poppins_800ExtraBold", color: THEME.textDark,
  },
  statLabel: {
    fontSize: 9.5, fontFamily: "Poppins_500Medium", color: THEME.textLight, marginTop: 2,
  },
  quickCard: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: THEME.card,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: THEME.primaryDark,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    elevation: 2,
  },
  quickIcon: {
    width: 40, height: 40, borderRadius: 11,
    alignItems: "center", justifyContent: "center",
  },
  quickTitle: {
    fontSize: 12, fontFamily: "Poppins_700Bold", color: THEME.textDark,
  },
  quickSub: {
    fontSize: 9.5, fontFamily: "Poppins_400Regular", color: THEME.textLight, marginTop: 2,
  },
  primaryAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: THEME.primary,
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 16,
    shadowColor: THEME.primaryDark,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    elevation: 5,
  },
  primaryIcon: {
    width: 42, height: 42, borderRadius: 13,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.24)",
  },
  primaryTitle: {
    fontSize: 15.5, fontFamily: "Poppins_700Bold", color: "#ffffff",
  },
  primarySub: {
    fontSize: 11, fontFamily: "Poppins_400Regular",
    color: "rgba(255,255,255,0.8)", marginTop: 2,
  },
  actionRow: {
    flexDirection: "row", gap: 9, marginTop: 10,
  },
  secondaryAction: {
    flex: 1,
    alignItems: "center",
    backgroundColor: THEME.card,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: THEME.primaryDark,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    elevation: 2,
  },
  secondaryIcon: {
    width: 36, height: 36, borderRadius: 11,
    alignItems: "center", justifyContent: "center", marginBottom: 7,
    backgroundColor: THEME.primaryBg,
  },
  secondaryTitle: {
    fontSize: 11, fontFamily: "Poppins_700Bold",
    color: THEME.textDark, textAlign: "center",
  },
});

const SL_DISTRICTS = [
  "Colombo","Gampaha","Kalutara","Kandy","Matale","Nuwara Eliya",
  "Galle","Matara","Hambantota","Jaffna","Kilinochchi","Mannar",
  "Moneragala","Ratnapura","Kegalle",
];

const SECONDARY_ACTIONS = [
  { label:"Find Farmers", icon:"search-outline",     screen:"BuyerMatch" },
  { label:"My Orders",    icon:"receipt-outline",    screen:"MyOrders"   },
  { label:"Messages",     icon:"chatbubble-outline", screen:"ChatList"   },
];

function Icon({lib,name,size,color}) {
  if(lib==="mci") return <MaterialCommunityIcons name={name} size={size} color={color}/>;
  if(lib==="mi")  return <MaterialIcons name={name} size={size} color={color}/>;
  return <Ionicons name={name} size={size} color={color}/>;
}

function getVegIcon(name="") {
  const n=name.toLowerCase();
  if(n.includes("carrot"))  return {icon:"carrot", color:"#e65100",bg:"#fff3e0"};
  if(n.includes("tomato"))  return {icon:"food-apple-outline", color:"#c62828",bg:"#ffebee"};
  if(n.includes("leek"))    return {icon:"sprout", color:"#2e7d32",bg:"#e8f5e9"};
  if(n.includes("cabbage")) return {icon:"leaf", color:"#388e3c",bg:"#f1f8e9"};
  if(n.includes("bean"))    return {icon:"seed-outline", color:"#558b2f",bg:"#f9fbe7"};
  if(n.includes("broccoli"))return {icon:"broccoli", color:"#388e3c",bg:"#e8f5e9"};
  if(n.includes("potato"))  return {icon:"food", color:"#795548",bg:"#efebe9"};
  if(n.includes("onion"))   return {icon:"circle-slice-8", color:"#7b1fa2",bg:"#f3e5f5"};
  return {icon:"leaf", color:"#C2410C",bg:"#FFF1E8"};
}

// Handles the real photos JSONB shape: [{ filename, url, is_cover }]
function parsePhotos(photos) {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos;
  if (typeof photos === "string" && photos !== "null") {
    try { return JSON.parse(photos); } catch { return []; }
  }
  return [];
}
function firstPhotoUri(photos) {
  const arr = parsePhotos(photos);
  const first = arr[0];
  const path = typeof first === "string" ? first : first?.url;
  return path ? `${FARMER_URL}${path}` : null;
}

function SectionHeader({iconLib,iconName,title,onSeeAll}) {
  return (
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
      <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
        <View style={{width:38,height:38,borderRadius:11,backgroundColor:THEME.primaryBg,alignItems:"center",justifyContent:"center"}}>
          <Icon lib={iconLib} name={iconName} size={20} color={THEME.primary}/>
        </View>
        <Text style={{fontSize:15,fontFamily:"Poppins_700Bold",color:THEME.textDark}}>{title}</Text>
      </View>
      {onSeeAll&&(
        <TouchableOpacity onPress={onSeeAll}
          style={{flexDirection:"row",alignItems:"center",gap:2,backgroundColor:THEME.primaryBg,paddingHorizontal:12,paddingVertical:6,borderRadius:20}}>
          <Text style={{fontSize:12,fontFamily:"Poppins_600SemiBold",color:THEME.primary}}>See All</Text>
          <MaterialIcons name="chevron-right" size={14} color={THEME.primary}/>
        </TouchableOpacity>
      )}
    </View>
  );
}

function DistrictScroll() {
  return (
    <View style={{marginBottom:22}}>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,marginBottom:10,gap:8}}>
        <Ionicons name="location-outline" size={15} color={THEME.primary}/>
        <Text style={{fontSize:13,fontFamily:"Poppins_700Bold",color:THEME.textDark}}>
          Farms delivering island-wide
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{paddingHorizontal:20,gap:8}}>
        {SL_DISTRICTS.map((d,i)=>(
          <View key={i} style={{
            backgroundColor:THEME.card,borderRadius:10,paddingHorizontal:14,paddingVertical:7,
            borderWidth:1,borderColor:THEME.border,flexDirection:"row",alignItems:"center",gap:5,
          }}>
            <Ionicons name="pin-outline" size={11} color={THEME.primary}/>
            <Text style={{fontSize:12,fontFamily:"Poppins_500Medium",color:THEME.textMid}}>{d}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export default function BuyerHome({navigation,route}) {
  const session   = useSession(route);
  const cart      = useCart();
  const { language, toggleLanguage } = useLanguage();
  const firstName = route?.params?.firstName||session.user?.first_name||"Buyer";
  const lastName  = route?.params?.lastName||session.user?.last_name||"";
  const buyerId   = session.buyerId;
  const token     = session.token;
  const district  = session.district||"";

  const [searchQuery,setSearchQuery]=useState("");
  const [searchFocused,setSearchFocused]=useState(false);
  const [vegetables,setVegetables]=useState([]);
  const [myOrders,setMyOrders]=useState([]);
  const [stats,setStats]=useState({totalOrders:0,activeOrders:0,totalSpent:0});
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(null);
  const [unread,setUnread]=useState(0);

  const [fontsLoaded]=useFonts({
    Poppins_400Regular,Poppins_500Medium,
    Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold,
  });

  // Reload every time the screen comes into view (e.g. after placing an order)
  const fetchData = useCallback(async ()=>{
    setLoadError(null);
    try{
      const [vegData,ordersData,statsData,notes]=await Promise.all([
        buyerApi.get("/listings/vegetables"),
        buyerApi.get(`/orders/buyer/${buyerId}?limit=3`,{token}),
        buyerApi.get(`/buyers/${buyerId}/stats`,{token}),
        buyerApi.get("/notifications",{token}).catch(()=>({unreadCount:0})),
      ]);
      setVegetables(vegData.data||[]);
      setMyOrders(ordersData.data||[]);
      setStats(statsData.data||{totalOrders:0,activeOrders:0,totalSpent:0});
      setUnread(notes.unreadCount||0);
    }catch(err){
      setLoadError(err.message);
    }finally{setLoading(false);}
  },[buyerId,token]);

  useFocusEffect(useCallback(()=>{ fetchData(); },[fetchData]));

  const filteredVegetables = vegetables.filter(veg=>{
    return veg.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // Real listings only — up to 8 shown on the home screen, "See All" for the rest.
  const homeVegetables = filteredVegetables.slice(0,8);
  const navParams = {token, buyerId, id:buyerId};

  if(!fontsLoaded) return (
    <View style={{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:THEME.bg}}>
      <ActivityIndicator size="large" color={THEME.primary}/>
    </View>
  );

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.primaryDark}/>

      {/* Header */}
      <View style={{
        backgroundColor:"#1E1B18",
        paddingHorizontal:20,paddingTop:52,paddingBottom:26,overflow:"hidden",
      }}>
        {/* Vegetable market photo behind the name, with a neutral dark fade so the text stays readable */}
        <Image source={BUYER_HERO} resizeMode="cover" style={{position:"absolute",top:0,left:0,width:"100%",height:"100%"}}/>
        <LinearGradient
          colors={["rgba(0,0,0,0.62)","rgba(0,0,0,0.25)","rgba(0,0,0,0.72)"]}
          locations={[0,0.45,1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
          <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
            <View style={{
              width:32,height:32,borderRadius:10,
              backgroundColor:"rgba(255,255,255,0.14)",
              borderWidth:1,borderColor:"rgba(255,255,255,0.24)",
              alignItems:"center",justifyContent:"center",
            }}>
              <Ionicons name="leaf" size={16} color="#fff"/>
            </View>
            <Text style={{fontSize:16,fontFamily:"Poppins_700Bold",color:"#fff"}}>FreshLanka</Text>
          </View>

          <View style={{flexDirection:"row",gap:10}}>
            {/* language switch: English ⇄ Sinhala (whole app) */}
            <TouchableOpacity
              onPress={toggleLanguage}
              accessibilityLabel="Change language"
              testID="buyer-language"
              style={{width:38,height:38,borderRadius:11,backgroundColor:"rgba(255,255,255,0.14)",borderWidth:1,borderColor:"rgba(255,255,255,0.2)",alignItems:"center",justifyContent:"center"}}>
              <Text style={{fontSize:12,fontFamily:"Poppins_700Bold",color:"#fff"}}>{language === "en" ? "සිං" : "EN"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={()=>navigation.navigate("Notifications",navParams)}
              style={{width:38,height:38,borderRadius:11,backgroundColor:"rgba(255,255,255,0.14)",borderWidth:1,borderColor:"rgba(255,255,255,0.2)",alignItems:"center",justifyContent:"center",position:"relative"}}>
              <Ionicons name="notifications-outline" size={19} color="#fff"/>
              {unread>0 && <View style={{position:"absolute",top:8,right:8,width:8,height:8,borderRadius:4,backgroundColor:"#ffb74d",borderWidth:1.5,borderColor:THEME.primaryDark}}/>}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={()=>navigation.navigate("CartScreen",navParams)}
              accessibilityLabel="Open cart"
              style={{width:38,height:38,borderRadius:11,backgroundColor:"rgba(255,255,255,0.14)",borderWidth:1,borderColor:"rgba(255,255,255,0.2)",alignItems:"center",justifyContent:"center"}}>
              <Ionicons name="cart-outline" size={19} color="#fff"/>
              {cart.count>0 && (
                <View style={{position:"absolute",top:-5,right:-5,minWidth:18,height:18,borderRadius:9,backgroundColor:"#ffb74d",alignItems:"center",justifyContent:"center",paddingHorizontal:4}}>
                  <Text style={{fontSize:10,fontFamily:"Poppins_700Bold",color:THEME.primaryDark}}>{cart.count}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={()=>navigation.navigate("BuyerProfile",navParams)}
              style={{width:38,height:38,borderRadius:11,backgroundColor:"rgba(255,255,255,0.14)",borderWidth:1,borderColor:"rgba(255,255,255,0.2)",alignItems:"center",justifyContent:"center"}}>
              <Ionicons name="person-outline" size={19} color="#fff"/>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{marginTop:18}}>
          <Text style={{fontSize:12,fontFamily:"Poppins_500Medium",color:"rgba(255,255,255,0.68)"}}>
            Welcome back
          </Text>
          <Text style={{fontSize:25,fontFamily:"Poppins_800ExtraBold",color:"#fff",lineHeight:31,marginTop:2,textShadowColor:"rgba(0,0,0,0.5)",textShadowOffset:{width:0,height:1},textShadowRadius:6}}>
            {firstName} {lastName}
          </Text>
          <Text style={{fontSize:12,fontFamily:"Poppins_400Regular",color:"rgba(255,255,255,0.72)",marginTop:4}}>
            Find fresh vegetables from local farmers
          </Text>
        </View>
      </View>

      <ScrollView style={{flex:1}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:40}}>
        {loadError ? <ErrorState message={loadError} onRetry={()=>{setLoading(true);fetchData();}}/> : null}

        {/* Search Bar */}
        <View style={{paddingHorizontal:20,marginTop:16,marginBottom:16}}>
          <View style={{
            flexDirection:"row",alignItems:"center",backgroundColor:THEME.card,
            borderRadius:12,paddingHorizontal:14,paddingVertical:4,
            borderWidth:1,borderColor:searchFocused?THEME.primary:THEME.border,gap:5,
          }}>
            <Ionicons name="search-outline" size={15} color={THEME.textLight}/>
            <TextInput
              style={{flex:1,fontSize:14,fontFamily:"Poppins_400Regular",color:THEME.textDark,paddingVertical:10}}
              placeholder="Search vegetables, farms..."
              placeholderTextColor={THEME.textLight}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={()=>setSearchFocused(true)}
              onBlur={()=>setSearchFocused(false)}
            />
            {searchQuery.length>0&&(
              <TouchableOpacity onPress={()=>setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color={THEME.textLight}/>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Hero banner */}
        <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
          <View style={{ height: 140, borderRadius: 18, overflow: "hidden" }}>
            <AppImage source={remote.harvest} radius={0} style={{ height: 140 }} />
            <LinearGradient
              colors={["transparent", "rgba(0,0,0,0.72)"]}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 14, paddingTop: 34 }}
            >
              <Text style={{ fontFamily: "Poppins_700Bold", fontSize: 15, color: "#fff" }}>
                Farm-fresh, every day
              </Text>
              <Text style={{ fontFamily: "Poppins_400Regular", fontSize: 11, color: "rgba(255,255,255,0.85)", marginTop: 2 }}>
                Support local farmers • Delivered to your door
              </Text>
            </LinearGradient>
          </View>
        </View>

        {/* Buyer stats (from database) */}
        <View style={{ flexDirection:"row", marginHorizontal:20, marginBottom:20, gap:10 }}>
          <View style={buyerStyles.statCard}>
            <View style={[buyerStyles.statIcon, { backgroundColor:THEME.primaryBg }]}>
              <Ionicons name="receipt-outline" size={16} color={THEME.primary}/>
            </View>
            <Text style={buyerStyles.statValue}>{loading ? "–" : stats.totalOrders}</Text>
            <Text style={buyerStyles.statLabel}>Total Orders</Text>
          </View>
          <View style={buyerStyles.statCard}>
            <View style={[buyerStyles.statIcon, { backgroundColor:"#fff3e0" }]}>
              <Ionicons name="time-outline" size={16} color="#c2410c"/>
            </View>
            <Text style={buyerStyles.statValue}>{loading ? "–" : stats.activeOrders}</Text>
            <Text style={buyerStyles.statLabel}>Active</Text>
          </View>
          <View style={buyerStyles.statCard}>
            <View style={[buyerStyles.statIcon, { backgroundColor:"#e3f2fd" }]}>
              <Ionicons name="wallet-outline" size={16} color="#1565c0"/>
            </View>
            <Text style={buyerStyles.statValue} numberOfLines={1}>
              {loading ? "–" : `Rs ${stats.totalSpent >= 1000 ? `${(stats.totalSpent/1000).toFixed(1)}K` : stats.totalSpent}`}
            </Text>
            <Text style={buyerStyles.statLabel}>Total Spent</Text>
          </View>
        </View>

        {/* Main actions */}
        <View style={{paddingHorizontal:20,marginBottom:22}}>
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={()=>navigation.navigate("VegetableList",navParams)}
            style={buyerStyles.primaryAction}>
            <View style={buyerStyles.primaryIcon}>
              <Ionicons name="storefront-outline" size={22} color="#ffffff"/>
            </View>
            <View style={{ flex:1 }}>
              <Text style={buyerStyles.primaryTitle}>Browse Vegetables</Text>
              <Text style={buyerStyles.primarySub}>Fresh listings from local farms</Text>
            </View>
            <Ionicons name="arrow-forward" size={19} color="rgba(255,255,255,0.9)"/>
          </TouchableOpacity>

          <View style={buyerStyles.actionRow}>
            {SECONDARY_ACTIONS.map((action,i)=>(
              <TouchableOpacity key={i} activeOpacity={0.82}
                onPress={()=>navigation.navigate(action.screen,navParams)}
                style={buyerStyles.secondaryAction}>
                <View style={buyerStyles.secondaryIcon}>
                  <Ionicons name={action.icon} size={18} color={THEME.primary}/>
                </View>
                <Text style={buyerStyles.secondaryTitle} numberOfLines={2}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* District Scroll */}
        <DistrictScroll />

        {/* Fresh Vegetables — real listings farmers have actually uploaded */}
        <View style={{paddingHorizontal:20,marginBottom:24}}>
          <SectionHeader iconLib="ion" iconName="leaf-outline" title="Fresh Vegetables" onSeeAll={()=>navigation.navigate("VegetableList",navParams)}/>

          {loading ? (
            <ActivityIndicator color={THEME.primary} style={{ marginTop: 12 }} />
          ) : homeVegetables.length === 0 ? (
            <View style={{ alignItems:"center", paddingVertical: 24 }}>
              <MaterialCommunityIcons name="sprout-outline" size={36} color={THEME.textLight} />
              <Text style={{ fontSize:13, fontFamily:"Poppins_500Medium", color:THEME.textLight, marginTop:8, textAlign:"center" }}>
                No vegetables listed yet.{"\n"}Check back soon — farmers add new stock regularly.
              </Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:14}}>
              {homeVegetables.map((veg,i)=>{
                const photoUri = firstPhotoUri(veg.photos);
                const iconMeta = getVegIcon(veg.name);
                return (
                  <TouchableOpacity key={veg.id ?? i} style={{
                    width:150,backgroundColor:THEME.card,borderRadius:16,padding:10,
                    borderWidth:1,borderColor:THEME.border,alignItems:"center",gap:6,
                  }} onPress={()=>navigation.navigate("VegetableDetail",{...navParams,listing:veg,vegetableId:veg.id})}>
                    {photoUri ? (
                      <Image
                        source={{ uri: photoUri }}
                        style={{ width:130, height:90, borderRadius:14, backgroundColor: iconMeta.bg }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={{
                        width:130,height:90,borderRadius:14,
                        backgroundColor:iconMeta.bg,
                        alignItems:"center",justifyContent:"center",
                      }}>
                        <Ionicons name={iconMeta.icon} size={30} color={iconMeta.color}/>
                      </View>
                    )}
                    <Text style={{fontSize:12,fontFamily:"Poppins_600SemiBold",color:THEME.textDark,textAlign:"center"}} numberOfLines={1}>{veg.name}</Text>
                    <Text style={{fontSize:12,fontFamily:"Poppins_500Medium",color:THEME.textMid}}>Rs {veg.price_per_kg ?? veg.price}/kg</Text>
                    <Text style={{fontSize:10,fontFamily:"Poppins_400Regular",color:THEME.textLight}} numberOfLines={1}>{veg.farm_name || veg.farmer || veg.district}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

      </ScrollView>
    </View>
  );
}
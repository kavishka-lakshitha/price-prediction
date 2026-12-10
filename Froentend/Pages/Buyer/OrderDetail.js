// Pages/Buyer/OrderDetail.js
import React, { useState, useEffect } from "react";
import { View, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator } from "react-native";
import { Text, Alert } from "../../i18n/autoTranslate"; // shows the text in Sinhala when Sinhala is selected
import { useFonts, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Ionicons } from "@expo/vector-icons";
import { BASE_URL } from "../../config";
import { buyerColors as THEME } from "../../theme/buyer";

// Matches the real order.status values stored in the database
// (Pending | Confirmed | Delivered | Cancelled — set by the farmer's View Orders screen)
const STATUS_CONFIG = {
  Pending:   {bg:"#fff8e1",color:"#b07d00",label:"Pending",   icon:"clock-outline"},
  Confirmed: {bg:"#e3f2fd",color:"#1565c0",label:"Confirmed", icon:"check-circle-outline"},
  Delivered: {bg:"#e8f5ee",color:"#1a7a3c",label:"Delivered", icon:"check-all"},
  Cancelled: {bg:"#ffebee",color:"#c62828",label:"Cancelled", icon:"close-circle-outline"},
};

function formatDate(d) { return new Date(d).toLocaleDateString("en-US",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}); }

function DetailRow({label,value,bold}) {
  return (
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#f0f5f0"}}>
      <Text style={{fontSize:13,fontFamily:"Poppins_400Regular",color:THEME.textLight}}>{label}</Text>
      <Text style={{flexShrink:1,marginLeft:12,textAlign:"right",fontSize:13,fontFamily:bold?"Poppins_700Bold":"Poppins_600SemiBold",color:bold?THEME.primary:THEME.textDark}}>{value}</Text>
    </View>
  );
}

export default function OrderDetail({navigation,route}) {
  const {orderId,token,buyerId}=route?.params||{};
  const [order,setOrder]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(null);
  const [cancelling,setCancelling]=useState(false);
  const [fontsLoaded]=useFonts({Poppins_400Regular,Poppins_500Medium,Poppins_600SemiBold,Poppins_700Bold,Poppins_800ExtraBold});

  useEffect(()=>{ fetchOrder(); },[]);

  async function fetchOrder(){
    setLoading(true);
    setError(null);
    try{
      const res=await fetch(`${BASE_URL}/orders/${orderId}`,{headers:{Authorization:`Bearer ${token}`,"ngrok-skip-browser-warning":"true"}});
      const data=await res.json();
      if(data.success) setOrder(data.data);
      else setError(data.error || "Could not load this order.");
    }
    catch(err){console.error(err.message); setError("Could not reach the server. Check your connection.");}
    finally{setLoading(false);}
  }

  async function handleCancel(){
    Alert.alert("Cancel Order","Are you sure you want to cancel this order?",[
      {text:"No",style:"cancel"},
      {text:"Yes, Cancel",style:"destructive",onPress:async()=>{
        setCancelling(true);
        try{
          const res=await fetch(`${BASE_URL}/orders/${orderId}/cancel`,{
            method:"PATCH",
            headers:{"Content-Type":"application/json","ngrok-skip-browser-warning":"true",Authorization:`Bearer ${token}`},
            body: JSON.stringify({ buyer_id: buyerId }),
          });
          const data=await res.json();
          if(data.success){Alert.alert("Success","Order cancelled successfully");fetchOrder();}
          else Alert.alert("Error",data.error || "Could not cancel this order.");
        }catch{Alert.alert("Error","Could not reach the server. Check your connection.");}
        finally{setCancelling(false);}
      }},
    ]);
  }

  if(!fontsLoaded||loading) return <View style={{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:THEME.bg}}><ActivityIndicator size="large" color={THEME.primary}/></View>;

  if(error || !order) return (
    <View style={{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:THEME.bg,padding:30,gap:12}}>
      <MaterialCommunityIcons name="alert-circle-outline" size={40} color={THEME.textLight} />
      <Text style={{fontFamily:"Poppins_500Medium",color:THEME.textLight,textAlign:"center"}}>{error || "Order not found"}</Text>
      <TouchableOpacity onPress={fetchOrder}><Text style={{color:THEME.primary,fontFamily:"Poppins_700Bold"}}>Retry</Text></TouchableOpacity>
    </View>
  );

  const cfg=STATUS_CONFIG[order.status]||{bg:"#f0f0f0",color:"#666",label:order.status,icon:"help"};
  const canCancel=["Pending","Confirmed"].includes(order.status);

  return (
    <View style={{flex:1,backgroundColor:THEME.bg}}>
      <StatusBar barStyle="dark-content" backgroundColor={THEME.bg}/>
      <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:20,paddingTop:52,paddingBottom:16}}>
        <TouchableOpacity accessibilityLabel="Back" onPress={()=>navigation.goBack()} style={{marginRight:12}}><Ionicons name="arrow-back" size={22} color={THEME.textDark}/></TouchableOpacity>
        <Text style={{fontSize:20,fontFamily:"Poppins_800ExtraBold",color:THEME.textDark}}>Order #{order.id}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:20,paddingBottom:40}}>
        {/* Status Banner */}
        <View style={{backgroundColor:cfg.bg,borderRadius:16,padding:16,flexDirection:"row",alignItems:"center",gap:12,marginBottom:20,borderWidth:1,borderColor:cfg.color+"33"}}>
          <View style={{width:44,height:44,borderRadius:12,backgroundColor:cfg.color+"22",alignItems:"center",justifyContent:"center"}}>
            <MaterialCommunityIcons name={cfg.icon} size={24} color={cfg.color}/>
          </View>
          <View>
            <Text style={{fontSize:15,fontFamily:"Poppins_700Bold",color:cfg.color}}>{cfg.label}</Text>
            <Text style={{fontSize:12,fontFamily:"Poppins_400Regular",color:cfg.color+"aa"}}>Placed on {formatDate(order.created_at)}</Text>
          </View>
        </View>

        {/* Order Summary */}
        <View style={{backgroundColor:THEME.card,borderRadius:16,padding:16,borderWidth:1,borderColor:THEME.border,marginBottom:16}}>
          <Text style={{fontSize:13,fontFamily:"Poppins_700Bold",color:THEME.textDark,marginBottom:8}}>Order Summary</Text>
          <DetailRow label="Vegetable"    value={order.vegetable_name}/>
          <DetailRow label="Quantity"     value={`${order.quantity_kg} kg`}/>
          <DetailRow label="Price per kg" value={`Rs.${order.price_per_kg}`}/>
          <DetailRow label="Total Amount" value={`Rs.${parseFloat(order.total_amount).toLocaleString()}`} bold/>
        </View>

        {/* Payment & Delivery */}
        <View style={{backgroundColor:THEME.card,borderRadius:16,padding:16,borderWidth:1,borderColor:THEME.border,marginBottom:16}}>
          <Text style={{fontSize:13,fontFamily:"Poppins_700Bold",color:THEME.textDark,marginBottom:8}}>Payment & Delivery</Text>
          <DetailRow label="Payment method" value={order.payment_method === "PayHere" ? "PayHere (online)" : "Cash on delivery"}/>
          <DetailRow label="Payment status" value={order.payment_method === "PayHere" ? (order.payment_status || "Unpaid") : (order.status === "Delivered" ? "Paid on delivery" : "Pay on delivery")}/>
          {order.checkout_ref ? <DetailRow label="Reference" value={order.checkout_ref}/> : null}
          {order.delivery_address ? <DetailRow label="Deliver to" value={order.delivery_address}/> : null}
          {order.contact_mobile ? <DetailRow label="Contact" value={order.contact_mobile}/> : null}
          {order.buyer_note ? <DetailRow label="Note" value={order.buyer_note}/> : null}
        </View>

        {/* Farmer Info */}
        <View style={{backgroundColor:THEME.card,borderRadius:16,padding:16,borderWidth:1,borderColor:THEME.border,marginBottom:16}}>
          <Text style={{fontSize:13,fontFamily:"Poppins_700Bold",color:THEME.textDark,marginBottom:8}}>Farmer Details</Text>
          <DetailRow label="Farm"     value={order.farm_name}/>
          <DetailRow label="Farmer"   value={order.farmer_name}/>
          <DetailRow label="District" value={order.farmer_district}/>
          <DetailRow label="Mobile"   value={order.farmer_mobile}/>
        </View>

        {/* Actions */}
        <View style={{gap:12,marginTop:8}}>
          {order.payment_method === "PayHere" && order.payment_status !== "Paid" && order.status !== "Cancelled" && order.checkout_ref ? (
            <TouchableOpacity activeOpacity={0.85}
              onPress={()=>navigation.navigate("PaymentSuccess",{checkoutRef:order.checkout_ref,method:"PayHere",total:order.total_amount,token,buyerId})}
              style={{backgroundColor:THEME.primary,borderRadius:16,paddingVertical:14,alignItems:"center",flexDirection:"row",justifyContent:"center",gap:8}}>
              <Ionicons name="card-outline" size={18} color="#fff"/>
              <Text style={{fontSize:14,fontFamily:"Poppins_700Bold",color:"#fff"}}>Complete payment</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity activeOpacity={0.8}
            onPress={()=>navigation.navigate("ChatScreen",{farmerId:order.farmer_id,farmerName:order.farm_name,token,buyerId,orderId:order.id})}
            style={{backgroundColor:THEME.card,borderRadius:16,paddingVertical:14,alignItems:"center",flexDirection:"row",justifyContent:"center",gap:8,borderWidth:1,borderColor:THEME.border}}>
            <Ionicons name="chatbubble-outline" size={18} color={THEME.primary}/>
            <Text style={{fontSize:14,fontFamily:"Poppins_700Bold",color:THEME.primary}}>Message Farmer</Text>
          </TouchableOpacity>
          {canCancel&&(
            <TouchableOpacity activeOpacity={0.8} onPress={handleCancel} disabled={cancelling}
              style={{backgroundColor:"#ffebee",borderRadius:16,paddingVertical:14,alignItems:"center",flexDirection:"row",justifyContent:"center",gap:8,borderWidth:1,borderColor:"#ffcdd2"}}>
              {cancelling?<ActivityIndicator color="#c62828"/>:<>
                <MaterialCommunityIcons name="close-circle-outline" size={18} color="#c62828"/>
                <Text style={{fontSize:14,fontFamily:"Poppins_700Bold",color:"#c62828"}}>Cancel Order</Text>
              </>}
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}